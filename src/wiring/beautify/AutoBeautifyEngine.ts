import type {
  RouteSkeleton, BeautifiedRoute, Obstacle, FanoutZone,
  ReadabilityIssue, Point, ComponentGeometry,
  BeautifyOptions
} from '../model/WiringTypes';
import { simplifyPath, ensureOrthogonal } from '../utils/PathUtils';
import { allocateLanes, applyLaneShifts } from './LaneAllocator';
import { detectSharedTrunks } from './SharedTrunkDetector';
import { analyzeFanoutAesthetics, applyFanoutFixes } from './FanoutAestheticsPass';
import { planBranchPoints } from './BranchPointPlanner';
import { detectBodyHugging, applyBodyHugFixes } from './BodyHuggingDetector';
import { planJumps } from '../presentation/JumpPlanner';
import { validateRenderedGeometry } from '../validation/RenderedGeometryValidator';
import { scoreRoute } from '../validation/ReadabilityScorer';
import { detectLooksLikeShort } from '../validation/LooksLikeShortDetector';

function safeApplyFix(
  originalPts: Point[],
  fixedPts: Point[],
  sk: RouteSkeleton,
  obstacles: Obstacle[],
  fanoutZones: FanoutZone[]
): Point[] {
  const origValid = validateRenderedGeometry(
    originalPts, sk.sourceStub.pin, sk.targetStub.pin, obstacles, fanoutZones
  );
  const fixedValid = validateRenderedGeometry(
    fixedPts, sk.sourceStub.pin, sk.targetStub.pin, obstacles, fanoutZones
  );
  if (fixedValid.valid) return fixedPts;
  if (!origValid.valid && fixedValid.errors.length <= origValid.errors.length) return fixedPts;
  return originalPts;
}

export function beautifyRoutes(
  skeletons: RouteSkeleton[],
  obstacles: Obstacle[],
  fanoutZones: FanoutZone[],
  _components: ComponentGeometry[],
  options: BeautifyOptions
): BeautifiedRoute[] {
  const results: BeautifiedRoute[] = [];
  const targetEdgeIds = options.edgeIds ? new Set(options.edgeIds) : null;
  
  const isTargetEdge = (id: string, points: Point[]) => {
    if (targetEdgeIds && !targetEdgeIds.has(id)) return false;
    if (options.region) {
      const r = options.region;
      return points.some(p => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    }
    return true;
  };

  const laneShifts = allocateLanes(skeletons);
  const beautifiedPoints = new Map<string, Point[]>();
  const lockedIndices = new Set<string>();

  for (const sk of skeletons) {
    if (options.respectLocks && options.lockedEdges?.includes(sk.edgeId)) {
      const manual = options.manualPoints?.[sk.edgeId];
      if (manual && manual.length >= 2) {
        // Heal manual routes if the component moved by pinning ends to current skeleton points 
        // and forcing an orthogonal connection to the rest of the fixed manual path.
        let orthoManual = [...manual];
        orthoManual[0] = { ...sk.points[0] };
        orthoManual[orthoManual.length - 1] = { ...sk.points[sk.points.length - 1] };
        
        orthoManual = ensureOrthogonal(orthoManual);
        orthoManual = simplifyPath(orthoManual);

        beautifiedPoints.set(sk.edgeId, orthoManual);
        lockedIndices.add(sk.edgeId);
        continue;
      }
    }
    const cleanPoints = simplifyPath(sk.points);
    const shifted = applyLaneShifts(cleanPoints, laneShifts, sk.edgeId);
    if (isTargetEdge(sk.edgeId, sk.points)) {
        const safe = safeApplyFix(sk.points, shifted, sk, obstacles, fanoutZones);
        beautifiedPoints.set(sk.edgeId, safe);
    } else {
        beautifiedPoints.set(sk.edgeId, sk.points);
    }
  }

  const bypassBeautify = (id: string) => lockedIndices.has(id);

    const fanoutResult = analyzeFanoutAesthetics(skeletons, fanoutZones, options);
    for (const sk of skeletons) {
      if (bypassBeautify(sk.edgeId)) continue;
      const pts = beautifiedPoints.get(sk.edgeId) || sk.points;
      if (isTargetEdge(sk.edgeId, pts)) {
          const fixed = applyFanoutFixes(pts, fanoutResult.fixes, sk.edgeId);
          const safe = safeApplyFix(pts, fixed, sk, obstacles, fanoutZones);
          beautifiedPoints.set(sk.edgeId, safe);
      }
    }

  const sharedTrunkIssues = detectSharedTrunks(skeletons);

  const allBodyHugIssues: ReadabilityIssue[] = [];
  for (const sk of skeletons) {
    if (bypassBeautify(sk.edgeId)) continue;
    const pts = beautifiedPoints.get(sk.edgeId) || sk.points;
    const bhResult = detectBodyHugging(sk.edgeId, pts, obstacles, sk.sourceStub.pin.nodeId, sk.targetStub.pin.nodeId);
    allBodyHugIssues.push(...bhResult.issues);
    if (bhResult.fixes.length > 0 && isTargetEdge(sk.edgeId, pts)) {
      const nudged = applyBodyHugFixes(pts, bhResult.fixes, sk.edgeId);
      const safe = safeApplyFix(pts, nudged, sk, obstacles, fanoutZones);
      beautifiedPoints.set(sk.edgeId, safe);
    }
  }

  const branchResult = planBranchPoints(skeletons, obstacles, fanoutZones);
  const branchIssues = branchResult.issues;
  const branchPoints = branchResult.branchPoints;

  const allSegments: Array<{ edgeId: string; p1: Point; p2: Point; isHoriz: boolean }> = [];
  for (const [edgeId, pts] of beautifiedPoints) {
    for (let i = 0; i < pts.length - 1; i++) {
      allSegments.push({
        edgeId, p1: pts[i], p2: pts[i + 1],
        isHoriz: Math.abs(pts[i].y - pts[i + 1].y) < 0.5,
      });
    }
  }

  const shortIssues = detectLooksLikeShort(
    skeletons.map(sk => ({
      edgeId: sk.edgeId,
      netId: sk.netId,
      points: beautifiedPoints.get(sk.edgeId) || sk.points,
      sourceStub: sk.sourceStub,
      targetStub: sk.targetStub,
    })),
    fanoutZones
  );

  for (const sk of skeletons) {
    const pts = beautifiedPoints.get(sk.edgeId) || sk.points;
    const edgeJumps = planJumps(sk.edgeId, pts, allSegments, fanoutZones, options.jumpPreferences);
    const polyline = buildPolyline(pts);
    const validation = validateRenderedGeometry(pts, sk.sourceStub.pin, sk.targetStub.pin, obstacles, fanoutZones);
    const edgeBranches = branchPoints.filter(bp => bp.edgeIds.includes(sk.edgeId));

    const routeQuality = scoreRoute(sk.edgeId, pts, obstacles, fanoutZones);
    const readability = {
      overall: routeQuality.score,
      metrics: {
        wireSpacing: 100, fanoutClarity: 100, branchClarity: 100, 
        jumpElegance: 100, traceability: 100, bodyDistance: 100
      },
      issues: routeQuality.issues
    };

    results.push({
      edgeId: sk.edgeId,
      netId: sk.netId,
      points: pts,
      polyline,
      jumps: edgeJumps,
      branchPoints: edgeBranches,
      locked: lockedIndices.has(sk.edgeId),
      validation,
      readability,
    });
  }

  return results;
}

function buildPolyline(pts: Point[]): string {
  if (pts.length === 0) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i].x} ${pts[i].y}`;
  }
  return d;
}
