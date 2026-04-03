/**
 * LooksLikeShortDetector.ts — Detect visually misleading geometry implying a short.
 * 
 * Detects:
 * - One visible spine feeding adjacent pins
 * - Bus-like line branching into adjacent power pins
 * - Branchpoint too close to pin rows
 * - Shared-looking entry into VCC/GND neighbors
 * - Distinct nets visually merged without clear semantics
 */
import type { ReadabilityIssue, Point, PinStub, FanoutZone } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';
import { isInsideFanoutZone } from '../model/FanoutZoneBuilder';

interface RouteInfo {
  edgeId: string;
  netId: string;
  points: Point[];
  sourceStub: PinStub;
  targetStub: PinStub;
}

/**
 * Detect visually misleading short-circuit appearances.
 */
export function detectLooksLikeShort(
  routes: RouteInfo[],
  fanoutZones: FanoutZone[]
): ReadabilityIssue[] {
  const issues: ReadabilityIssue[] = [];

  // Check 1: Shared vertical/horizontal spine feeding adjacent pins
  for (let i = 0; i < routes.length; i++) {
    for (let j = i + 1; j < routes.length; j++) {
      const a = routes[i], b = routes[j];
      if (a.netId === b.netId) continue; // same net is OK
      
      // Check if source stubs share a collector
      if (a.sourceStub.pin.nodeId === b.sourceStub.pin.nodeId &&
          a.sourceStub.pin.side === b.sourceStub.pin.side) {
        // Same component, same side — check if stub endpoints are too close
        const stubDist = Math.abs(a.sourceStub.end.x - b.sourceStub.end.x) +
                        Math.abs(a.sourceStub.end.y - b.sourceStub.end.y);
        if (stubDist < C.MIN_WIRE_SPACING) {
          issues.push({
            type: 'looks_like_short',
            severity: 'error',
            description: `Adjacent pins on ${a.sourceStub.pin.nodeId} ${a.sourceStub.pin.side} side: stubs ` +
                         `are only ${stubDist.toFixed(0)}px apart (looks like a short)`,
            edgeIds: [a.edgeId, b.edgeId],
            location: a.sourceStub.end,
          });
        }
      }

      // Check for shared vertical spine segments near components
      const spineIssue = checkSharedSpineNearBody(a, b, fanoutZones);
      if (spineIssue) issues.push(spineIssue);
    }
  }

  // Check 2: Branchpoints inside fanout zones
  for (const route of routes) {
    for (let i = 2; i < route.points.length - 2; i++) {
      const pt = route.points[i];
      const zone = isInsideFanoutZone(pt, fanoutZones);
      if (zone && zone.nodeId !== route.sourceStub.pin.nodeId &&
          zone.nodeId !== route.targetStub.pin.nodeId) {
        issues.push({
          type: 'cramped_branch',
          severity: 'warning',
          description: `Vertex near ${zone.nodeId} fanout zone — may look like component pin connection`,
          edgeIds: [route.edgeId],
          location: pt,
        });
      }
    }
  }

  return issues;
}

function checkSharedSpineNearBody(
  a: RouteInfo, b: RouteInfo, fanoutZones: FanoutZone[]
): ReadabilityIssue | null {
  // Look for vertical segments in both routes at similar X, within fanout zones
  for (let ai = 0; ai < a.points.length - 1; ai++) {
    const ap1 = a.points[ai], ap2 = a.points[ai + 1];
    if (Math.abs(ap1.x - ap2.x) > 0.5) continue; // not vertical
    
    for (let bi = 0; bi < b.points.length - 1; bi++) {
      const bp1 = b.points[bi], bp2 = b.points[bi + 1];
      if (Math.abs(bp1.x - bp2.x) > 0.5) continue; // not vertical
      
      // Both vertical, check X proximity
      if (Math.abs(ap1.x - bp1.x) < C.SHARED_TRUNK_THRESHOLD) {
        const aMin = Math.min(ap1.y, ap2.y), aMax = Math.max(ap1.y, ap2.y);
        const bMin = Math.min(bp1.y, bp2.y), bMax = Math.max(bp1.y, bp2.y);
        const overlap = Math.min(aMax, bMax) - Math.max(aMin, bMin);
        
        if (overlap > 10) {
          const midPt: Point = { x: ap1.x, y: (Math.max(aMin, bMin) + Math.min(aMax, bMax)) / 2 };
          // Is this inside a fanout zone?
          const zone = isInsideFanoutZone(midPt, fanoutZones);
          if (zone) {
            return {
              type: 'looks_like_short',
              severity: 'error',
              description: `Shared vertical spine at x=${ap1.x.toFixed(0)} inside ${zone.nodeId} fanout — ` +
                           `looks like adjacent pins are shorted`,
              edgeIds: [a.edgeId, b.edgeId],
              location: midPt,
            };
          }
        }
      }
    }
  }
  return null;
}
