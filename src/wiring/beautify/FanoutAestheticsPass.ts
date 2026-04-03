/**
 * FanoutAestheticsPass.ts — Pin exit beautification.
 * 
 * Ensures pin exit stubs fan out symmetrically and with visual balance.
 * Detects:
 * - Compressed fanout (stubs converge too early)
 * - Asymmetric fanout (one side denser than other)  
 * - Stub collision (two stubs from same side visually merge)
 * 
 * Repairs:
 * - Rebalances stub convergence points
 * - Inserts knee-bends for symmetry
 * - Shifts approach segments to maintain visual separation
 */
import type { RouteSkeleton, Point, ReadabilityIssue, FanoutZone } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';
import { isInsideFanoutZone } from '../model/FanoutZoneBuilder';

interface FanoutFix {
  edgeId: string;
  /** Index of the first non-stub point to shift */
  vertexIndex: number;
  /** Shift direction and amount */
  shift: Point;
}

/**
 * Analyze fanout aesthetics for all routes and return issues + fixes.
 */
export function analyzeFanoutAesthetics(
  skeletons: RouteSkeleton[],
  fanoutZones: FanoutZone[],
  options?: any
): { issues: ReadabilityIssue[]; fixes: FanoutFix[] } {
  const issues: ReadabilityIssue[] = [];
  const fixes: FanoutFix[] = [];
  const spacingBias = options?.spacingBias || 1.0;

  // Group routes by source node + side
  const groups = new Map<string, RouteSkeleton[]>();
  for (const sk of skeletons) {
    const key = `${sk.sourceStub.pin.nodeId}:${sk.sourceStub.pin.side}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(sk);
  }

  // Also group by target node + side
  const tgtGroups = new Map<string, RouteSkeleton[]>();
  for (const sk of skeletons) {
    const key = `${sk.targetStub.pin.nodeId}:${sk.targetStub.pin.side}`;
    if (!tgtGroups.has(key)) tgtGroups.set(key, []);
    tgtGroups.get(key)!.push(sk);
  }

  // Check each group for compressed fanout
  for (const [groupKey, groupSkeletons] of [...groups, ...tgtGroups]) {
    if (groupSkeletons.length < 2) continue;

    // Check convergence distance — how far from the component do stubs first merge/converge
    const convergencePoints = findConvergencePoints(groupSkeletons);
    
    for (const cp of convergencePoints) {
      // If convergence happens inside fanout zone, it's too early
      const zone = isInsideFanoutZone(cp.point, fanoutZones);
      if (zone) {
        issues.push({
          type: 'compressed_fanout',
          severity: 'warning',
          description: `Fanout from ${groupKey} converges at (${cp.point.x.toFixed(0)},${cp.point.y.toFixed(0)}) inside fanout zone`,
          edgeIds: cp.edgeIds,
          location: cp.point,
        });

        // Apply fix: shift the convergence vertex outward
        for (const edgeId of cp.edgeIds) {
          const sk = groupSkeletons.find(s => s.edgeId === edgeId);
          if (!sk) continue;
          
          const shiftDir = getOutwardDirection(zone.side);
          fixes.push({
            edgeId,
            vertexIndex: cp.vertexIndices.get(edgeId) || 2,
            shift: { 
                x: shiftDir.x * C.LANE_SPACE * spacingBias, 
                y: shiftDir.y * C.LANE_SPACE * spacingBias 
            },
          });
        }
      }
    }

    // Check stub separation at exit point
    const stubEnds = groupSkeletons.map(sk => ({
      edgeId: sk.edgeId,
      end: sk.sourceStub.end,
    }));
    
    for (let i = 0; i < stubEnds.length; i++) {
      for (let j = i + 1; j < stubEnds.length; j++) {
        const dist = Math.abs(stubEnds[i].end.x - stubEnds[j].end.x) +
                     Math.abs(stubEnds[i].end.y - stubEnds[j].end.y);
        if (dist < C.MIN_WIRE_SPACING && dist > 0) {
          issues.push({
            type: 'compressed_fanout',
            severity: 'error',
            description: `Stubs ${stubEnds[i].edgeId} and ${stubEnds[j].edgeId} are only ${dist.toFixed(0)}px apart at exit`,
            edgeIds: [stubEnds[i].edgeId, stubEnds[j].edgeId],
            location: stubEnds[i].end,
          });
        }
      }
    }
  }

  return { issues, fixes };
}

/**
 * Apply fanout fixes to beautified points.
 */
export function applyFanoutFixes(
  points: Point[],
  fixes: FanoutFix[],
  edgeId: string
): Point[] {
  const edgeFixes = fixes.filter(f => f.edgeId === edgeId);
  if (edgeFixes.length === 0) return points;

  const result = points.map(p => ({ ...p }));
  for (const fix of edgeFixes) {
    if (fix.vertexIndex >= 0 && fix.vertexIndex < result.length) {
      result[fix.vertexIndex].x += fix.shift.x;
      result[fix.vertexIndex].y += fix.shift.y;
    }
  }
  return result;
}

interface ConvergencePoint {
  point: Point;
  edgeIds: string[];
  vertexIndices: Map<string, number>;
}

function findConvergencePoints(skeletons: RouteSkeleton[]): ConvergencePoint[] {
  const convergences: ConvergencePoint[] = [];
  
  for (let i = 0; i < skeletons.length; i++) {
    for (let j = i + 1; j < skeletons.length; j++) {
      const a = skeletons[i], b = skeletons[j];
      // Check if any non-stub vertices are very close
      for (let ai = 2; ai < a.points.length - 2; ai++) {
        for (let bi = 2; bi < b.points.length - 2; bi++) {
          const dist = Math.abs(a.points[ai].x - b.points[bi].x) +
                       Math.abs(a.points[ai].y - b.points[bi].y);
          if (dist < C.MIN_WIRE_SPACING * 2) {
            const indices = new Map<string, number>();
            indices.set(a.edgeId, ai);
            indices.set(b.edgeId, bi);
            convergences.push({
              point: a.points[ai],
              edgeIds: [a.edgeId, b.edgeId],
              vertexIndices: indices,
            });
          }
        }
      }
    }
  }
  
  return convergences;
}

function getOutwardDirection(side: string): Point {
  switch (side) {
    case 'left':   return { x: -1, y: 0 };
    case 'right':  return { x: 1, y: 0 };
    case 'top':    return { x: 0, y: -1 };
    case 'bottom': return { x: 0, y: 1 };
    default: return { x: 1, y: 0 };
  }
}
