/**
 * LaneAllocator.ts — Assign visually distinct lanes in crowded corridors.
 * 
 * Detects corridors where multiple routes run parallel, and assigns
 * consistent spacing between them to prevent "shared trunk" appearance.
 */
import type { RouteSkeleton, Point } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';

interface LaneShift {
  edgeId: string;
  segIndex: number;
  shiftAmount: number;
  direction: 'x' | 'y';
}

/**
 * Detect parallel segments between different routes and assign lane offsets.
 */
export function allocateLanes(skeletons: RouteSkeleton[]): LaneShift[] {
  const shifts: LaneShift[] = [];
  const allSegs: Array<{ edgeId: string; segIdx: number; p1: Point; p2: Point; isHoriz: boolean }> = [];

  // Collect all segments
  for (const sk of skeletons) {
    for (let i = 0; i < sk.points.length - 1; i++) {
      const p1 = sk.points[i], p2 = sk.points[i + 1];
      allSegs.push({
        edgeId: sk.edgeId, segIdx: i, p1, p2,
        isHoriz: Math.abs(p1.y - p2.y) < 0.5,
      });
    }
  }

  // Find parallel overlapping segments between different edges
  for (let i = 0; i < allSegs.length; i++) {
    for (let j = i + 1; j < allSegs.length; j++) {
      const a = allSegs[i], b = allSegs[j];
      if (a.edgeId === b.edgeId) continue;
      if (a.isHoriz !== b.isHoriz) continue;

      if (a.isHoriz) {
        // Both horizontal, check if at same Y within threshold
        if (Math.abs(a.p1.y - b.p1.y) < C.SHARED_TRUNK_THRESHOLD) {
          const aMin = Math.min(a.p1.x, a.p2.x), aMax = Math.max(a.p1.x, a.p2.x);
          const bMin = Math.min(b.p1.x, b.p2.x), bMax = Math.max(b.p1.x, b.p2.x);
          const overlap = Math.min(aMax, bMax) - Math.max(aMin, bMin);
          if (overlap > C.SHARED_TRUNK_MIN_LENGTH) {
            // These look like a shared trunk — assign lane shift
            shifts.push({
              edgeId: b.edgeId,
              segIndex: b.segIdx,
              shiftAmount: C.MIN_WIRE_SPACING,
              direction: 'y',
            });
          }
        }
      } else {
        // Both vertical, check if at same X within threshold
        if (Math.abs(a.p1.x - b.p1.x) < C.SHARED_TRUNK_THRESHOLD) {
          const aMin = Math.min(a.p1.y, a.p2.y), aMax = Math.max(a.p1.y, a.p2.y);
          const bMin = Math.min(b.p1.y, b.p2.y), bMax = Math.max(b.p1.y, b.p2.y);
          const overlap = Math.min(aMax, bMax) - Math.max(aMin, bMin);
          if (overlap > C.SHARED_TRUNK_MIN_LENGTH) {
            shifts.push({
              edgeId: b.edgeId,
              segIndex: b.segIdx,
              shiftAmount: C.MIN_WIRE_SPACING,
              direction: 'x',
            });
          }
        }
      }
    }
  }

  return shifts;
}

/**
 * Apply lane shifts to a skeleton's points.
 * Returns a new set of points with shift applied.
 */
export function applyLaneShifts(points: Point[], shifts: LaneShift[], edgeId: string): Point[] {
  const result = points.map(p => ({ ...p }));
  const edgeShifts = shifts.filter(s => s.edgeId === edgeId);

  for (const shift of edgeShifts) {
    const i = shift.segIndex;
    if (i < 0 || i >= result.length - 1) continue;
    
    if (shift.direction === 'y') {
      // Shift both endpoints of this segment vertically
      result[i].y += shift.shiftAmount;
      result[i + 1].y += shift.shiftAmount;
    } else {
      result[i].x += shift.shiftAmount;
      result[i + 1].x += shift.shiftAmount;
    }
  }

  return result;
}
