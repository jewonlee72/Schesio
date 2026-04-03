/**
 * ObstacleMap.ts — Hard and soft obstacle representation.
 * 
 * Hard keepout: route MUST NOT penetrate (body + clearance)
 * Soft readability: route SHOULD avoid (larger clearance for beauty scoring)
 */
import type { ComponentGeometry, Obstacle, Rect, Point } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';

/**
 * Build obstacle list from component geometries.
 */
export function buildObstacles(components: ComponentGeometry[]): Obstacle[] {
  return components.map(comp => ({
    nodeId: comp.nodeId,
    hardRect: inflateRect(comp.bodyRect, C.HARD_CLEARANCE),
    softRect: inflateRect(comp.bodyRect, C.SOFT_CLEARANCE),
  }));
}

/**
 * Inflate a rectangle by a uniform margin.
 */
export function inflateRect(r: Rect, margin: number): Rect {
  return {
    x: r.x - margin,
    y: r.y - margin,
    w: r.w + 2 * margin,
    h: r.h + 2 * margin,
  };
}

/**
 * Check if a line segment intersects a rectangle (with optional margin).
 */
export function segmentIntersectsRect(p1: Point, p2: Point, r: Rect, margin = 0): boolean {
  const mr = margin > 0 ? inflateRect(r, margin) : r;
  const minX = Math.min(p1.x, p2.x), maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y), maxY = Math.max(p1.y, p2.y);
  if (maxX < mr.x || minX > mr.x + mr.w || maxY < mr.y || minY > mr.y + mr.h) return false;
  return true;
}

/**
 * Check if a point is strictly inside a rectangle.
 */
export function pointInsideRect(pt: Point, r: Rect): boolean {
  return pt.x > r.x && pt.x < r.x + r.w && pt.y > r.y && pt.y < r.y + r.h;
}

/**
 * Check if any segment in a path crosses any hard obstacle.
 * Optionally excludes obstacles belonging to specified node IDs (source/target).
 */
export function pathCrossesObstacles(
  points: Point[],
  obstacles: Obstacle[],
  excludeNodeIds: string[] = [],
  startSeg = 0,
  endSeg = -1
): string[] {
  const errors: string[] = [];
  const obs = obstacles.filter(o => !excludeNodeIds.includes(o.nodeId));
  const end = endSeg < 0 ? points.length - 1 : endSeg;
  
  for (let i = startSeg; i < end; i++) {
    for (const o of obs) {
      if (segmentIntersectsRect(points[i], points[i + 1], o.hardRect)) {
        errors.push(`Seg ${i} crosses ${o.nodeId} body`);
        break;
      }
    }
  }
  return errors;
}

/**
 * Measure how much of a path is "body-hugging" (within soft clearance but outside hard).
 * Returns total length of body-hugging segments and list of affected segments.
 */
export function measureBodyHugging(
  points: Point[],
  obstacles: Obstacle[]
): { totalLength: number; segments: number[] } {
  let totalLength = 0;
  const segments: number[] = [];
  
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i], p2 = points[i + 1];
    const len = Math.abs(p1.x - p2.x) + Math.abs(p1.y - p2.y);
    
    for (const o of obstacles) {
      // Inside soft but not inside hard = body-hugging
      if (segmentIntersectsRect(p1, p2, o.softRect) &&
          !segmentIntersectsRect(p1, p2, o.hardRect)) {
        if (len >= C.BODY_HUG_MIN_LENGTH) {
          totalLength += len;
          segments.push(i);
        }
        break;
      }
    }
  }
  
  return { totalLength, segments };
}

/**
 * Get all hard obstacle rects (for pattern routing).
 */
export function getHardRects(obstacles: Obstacle[]): Rect[] {
  return obstacles.map(o => o.hardRect);
}
