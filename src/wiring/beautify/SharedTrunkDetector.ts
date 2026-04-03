/**
 * SharedTrunkDetector.ts — Detect when distinct nets LOOK like one electrical trunk.
 */
import type { RouteSkeleton, ReadabilityIssue, Point } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';

/**
 * Detect shared-trunk appearances between different routes.
 */
export function detectSharedTrunks(skeletons: RouteSkeleton[]): ReadabilityIssue[] {
  const issues: ReadabilityIssue[] = [];
  
  for (let i = 0; i < skeletons.length; i++) {
    for (let j = i + 1; j < skeletons.length; j++) {
      const a = skeletons[i], b = skeletons[j];
      if (a.netId === b.netId) continue; // same net may intentionally share
      
      const overlaps = findParallelOverlaps(a.points, b.points);
      for (const overlap of overlaps) {
        if (overlap.length > C.SHARED_TRUNK_MIN_LENGTH) {
          issues.push({
            type: 'shared_trunk',
            severity: overlap.length > 60 ? 'error' : 'warning',
            description: `Nets ${a.netId} and ${b.netId} share ${overlap.length.toFixed(0)}px of visually identical path`,
            edgeIds: [a.edgeId, b.edgeId],
            location: overlap.midpoint,
          });
        }
      }
    }
  }
  
  return issues;
}

interface Overlap {
  length: number;
  midpoint: Point;
}

function findParallelOverlaps(ptsA: Point[], ptsB: Point[]): Overlap[] {
  const overlaps: Overlap[] = [];
  
  for (let ai = 0; ai < ptsA.length - 1; ai++) {
    const a1 = ptsA[ai], a2 = ptsA[ai + 1];
    const aIsH = Math.abs(a1.y - a2.y) < 0.5;
    
    for (let bi = 0; bi < ptsB.length - 1; bi++) {
      const b1 = ptsB[bi], b2 = ptsB[bi + 1];
      const bIsH = Math.abs(b1.y - b2.y) < 0.5;
      
      if (aIsH !== bIsH) continue;
      
      if (aIsH) {
        // Both horizontal — check Y proximity and X overlap
        if (Math.abs(a1.y - b1.y) < C.SHARED_TRUNK_THRESHOLD) {
          const aMin = Math.min(a1.x, a2.x), aMax = Math.max(a1.x, a2.x);
          const bMin = Math.min(b1.x, b2.x), bMax = Math.max(b1.x, b2.x);
          const overlapLen = Math.min(aMax, bMax) - Math.max(aMin, bMin);
          if (overlapLen > 0) {
            overlaps.push({
              length: overlapLen,
              midpoint: { x: (Math.max(aMin, bMin) + Math.min(aMax, bMax)) / 2, y: a1.y },
            });
          }
        }
      } else {
        // Both vertical — check X proximity and Y overlap
        if (Math.abs(a1.x - b1.x) < C.SHARED_TRUNK_THRESHOLD) {
          const aMin = Math.min(a1.y, a2.y), aMax = Math.max(a1.y, a2.y);
          const bMin = Math.min(b1.y, b2.y), bMax = Math.max(b1.y, b2.y);
          const overlapLen = Math.min(aMax, bMax) - Math.max(aMin, bMin);
          if (overlapLen > 0) {
            overlaps.push({
              length: overlapLen,
              midpoint: { x: a1.x, y: (Math.max(aMin, bMin) + Math.min(aMax, bMax)) / 2 },
            });
          }
        }
      }
    }
  }
  
  return overlaps;
}
