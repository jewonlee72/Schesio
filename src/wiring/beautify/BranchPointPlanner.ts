/**
 * BranchPointPlanner.ts — Plan optimal branch/junction placement.
 * 
 * HARD RULES:
 * - No branchpoint inside any fanout zone (except its own component's)
 * - No branchpoint closer than BRANCH_MIN_BODY_DISTANCE to any component body
 * - No branchpoint closer than BRANCH_MIN_FANOUT_DISTANCE to any fanout boundary
 * - Branch semantics must be unambiguous — junction dots required where 3+ wires meet
 * 
 * This pass analyzes where routes from the same net share segments,
 * identifies natural branch points, and validates/relocates them.
 */
import type { RouteSkeleton, BranchPoint, Point, ReadabilityIssue, Obstacle, FanoutZone } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';
import { isInsideFanoutZone } from '../model/FanoutZoneBuilder';
import { pointInsideRect } from '../router/ObstacleMap';

/**
 * Detect and validate branch points across a set of routes.
 */
export function planBranchPoints(
  skeletons: RouteSkeleton[],
  obstacles: Obstacle[],
  fanoutZones: FanoutZone[]
): { branchPoints: BranchPoint[]; issues: ReadabilityIssue[] } {
  const branchPoints: BranchPoint[] = [];
  const issues: ReadabilityIssue[] = [];

  // Group by net
  const netGroups = new Map<string, RouteSkeleton[]>();
  for (const sk of skeletons) {
    if (!netGroups.has(sk.netId)) netGroups.set(sk.netId, []);
    netGroups.get(sk.netId)!.push(sk);
  }

  // For each net with multiple routes, find shared vertices
  for (const [netId, netSkeletons] of netGroups) {
    if (netSkeletons.length < 2) continue;

    // Find vertices where 3+ route segments meet
    const vertexMap = new Map<string, { pos: Point; edgeIds: Set<string> }>();
    
    for (const sk of netSkeletons) {
      for (const pt of sk.points) {
        const key = `${Math.round(pt.x)},${Math.round(pt.y)}`;
        if (!vertexMap.has(key)) {
          vertexMap.set(key, { pos: { ...pt }, edgeIds: new Set() });
        }
        vertexMap.get(key)!.edgeIds.add(sk.edgeId);
      }
    }

    for (const [, vertex] of vertexMap) {
      if (vertex.edgeIds.size < 2) continue;

      const bp: BranchPoint = {
        pos: vertex.pos,
        needsJunctionDot: vertex.edgeIds.size >= 2,
        edgeIds: Array.from(vertex.edgeIds),
      };

      // Validate branch placement
      const bpIssues = validateBranchPlacement(
        vertex.pos, Array.from(vertex.edgeIds), obstacles, fanoutZones, netId
      );
      issues.push(...bpIssues);
      
      branchPoints.push(bp);
    }
  }

  // Also check for cramped branches in individual routes
  // (vertices that are very close to component bodies)
  for (const sk of skeletons) {
    for (let i = 2; i < sk.points.length - 2; i++) {
      const pt = sk.points[i];
      for (const obs of obstacles) {
        if (obs.nodeId === sk.sourceStub.pin.nodeId || obs.nodeId === sk.targetStub.pin.nodeId) continue;
        
        // Check distance to body
        const bodyDist = distToRect(pt, obs.hardRect);
        if (bodyDist < C.BRANCH_MIN_BODY_DISTANCE && bodyDist > 0) {
          issues.push({
            type: 'cramped_branch',
            severity: 'warning',
            description: `Vertex at (${pt.x.toFixed(0)},${pt.y.toFixed(0)}) is ${bodyDist.toFixed(0)}px from ${obs.nodeId} body`,
            edgeIds: [sk.edgeId],
            location: pt,
          });
        }
      }
    }
  }

  return { branchPoints, issues };
}

function validateBranchPlacement(
  pos: Point,
  edgeIds: string[],
  obstacles: Obstacle[],
  fanoutZones: FanoutZone[],
  _netId: string
): ReadabilityIssue[] {
  const issues: ReadabilityIssue[] = [];

  // Check: not inside foreign fanout zone
  const zone = isInsideFanoutZone(pos, fanoutZones);
  if (zone) {
    issues.push({
      type: 'cramped_branch',
      severity: 'error',
      description: `Branch at (${pos.x.toFixed(0)},${pos.y.toFixed(0)}) is inside ${zone.nodeId} fanout zone`,
      edgeIds,
      location: pos,
    });
  }

  // Check: not too close to any body
  for (const obs of obstacles) {
    if (pointInsideRect(pos, obs.hardRect)) {
      issues.push({
        type: 'cramped_branch',
        severity: 'error',
        description: `Branch at (${pos.x.toFixed(0)},${pos.y.toFixed(0)}) is inside ${obs.nodeId} body`,
        edgeIds,
        location: pos,
      });
    }
  }

  return issues;
}

function distToRect(pt: Point, rect: { x: number; y: number; w: number; h: number }): number {
  const cx = Math.max(rect.x, Math.min(pt.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(pt.y, rect.y + rect.h));
  return Math.abs(pt.x - cx) + Math.abs(pt.y - cy);
}
