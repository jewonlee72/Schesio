import type { JumpDecoration, Point, FanoutZone } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';
import { isInsideFanoutZone } from '../model/FanoutZoneBuilder';

interface SegInfo {
  edgeId: string;
  p1: Point;
  p2: Point;
  isHoriz: boolean;
}

/**
 * Plan jump decorations for a single edge's path against all other segments.
 */
export function planJumps(
  edgeId: string,
  points: Point[],
  allSegments: SegInfo[],
  fanoutZones: FanoutZone[],
  preferences?: Record<string, 'above' | 'below' | 'none'>
): JumpDecoration[] {
  const jumps: JumpDecoration[] = [];

  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i], p2 = points[i + 1];
    const isHoriz = Math.abs(p1.y - p2.y) < 0.5;
    
    const minX = Math.min(p1.x, p2.x), maxX = Math.max(p1.x, p2.x);
    const minY = Math.min(p1.y, p2.y), maxY = Math.max(p1.y, p2.y);
    const dir = isHoriz ? (p2.x > p1.x ? 1 : -1) : (p2.y > p1.y ? 1 : -1);

    for (const other of allSegments) {
      if (other.edgeId === edgeId) continue;
      if (other.isHoriz === isHoriz) continue; // Only cross perpendicular segments

      // Determine intersection point based on which one is horizontal
      const crossPoint: Point = isHoriz 
        ? { x: other.p1.x, y: p1.y } 
        : { x: p1.x, y: other.p1.y };

      const oMinX = Math.min(other.p1.x, other.p2.x), oMaxX = Math.max(other.p1.x, other.p2.x);
      const oMinY = Math.min(other.p1.y, other.p2.y), oMaxY = Math.max(other.p1.y, other.p2.y);

      // Check if crossing is valid (strictly within segments, not at ends)
      const buffer = 4;
      const isOnThis = isHoriz 
        ? (crossPoint.x > minX + buffer && crossPoint.x < maxX - buffer)
        : (crossPoint.y > minY + buffer && crossPoint.y < maxY - buffer);
      const isOnOther = !isHoriz
        ? (crossPoint.x > oMinX + buffer && crossPoint.x < oMaxX - buffer)
        : (crossPoint.y > oMinY + buffer && crossPoint.y < oMaxY - buffer);

      if (isOnThis && isOnOther) {
        // Skip jumps inside fanout zones
        if (isInsideFanoutZone(crossPoint, fanoutZones)) continue;
        
        // Skip if too close to an existing jump on this edge
        const tooClose = jumps.some(j => 
          Math.abs(j.pos.x - crossPoint.x) < 10 &&
          Math.abs(j.pos.y - crossPoint.y) < 10
        );
        if (tooClose) continue;

        // Determination Rule: Which edge "jumps" over the other?
        // Deterministic choice based on edge ID to avoid double jumps or flickering
        const key = [edgeId, other.edgeId].sort().join(':');
        const pref = preferences ? preferences[key] : undefined;

        if (pref === 'none') continue;

        // If no preference, we decide based on ID alphabetical order:
        // The edge that comes first in alphabetical order jumps.
        const shouldJump = pref !== undefined 
          ? (pref === 'above' || pref === 'below')
          : (edgeId < other.edgeId);

        if (shouldJump) {
          jumps.push({
            pos: crossPoint,
            dir: (pref === 'below') ? -dir : dir,
            radius: C.JUMP_RADIUS,
            crossingEdgeId: other.edgeId,
            userPreference: pref || 'above'
          });
        }
      }
    }
  }

  // Sort jumps by path position for consistent rendering
  jumps.sort((a, b) => (a.pos.x + a.pos.y) - (b.pos.x + b.pos.y));
  return jumps;
}
