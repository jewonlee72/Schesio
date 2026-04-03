import type { Point } from '../model/WiringTypes';

/**
 * Snap a single coordinate to the 20px grid.
 */
export function snap(val: number): number {
  return Math.round(val / 20) * 20;
}

/**
 * Remove collinear points from a path.
 * e.g., (0,0) -> (10,0) -> (20,0) becomes (0,0) -> (20,0)
 */
export function simplifyPath(pts: Point[]): Point[] {
  if (pts.length < 3) return pts;
  const result: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = result[result.length - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const collinearX = Math.abs(prev.x - curr.x) < 0.1 && Math.abs(curr.x - next.x) < 0.1;
    const collinearY = Math.abs(prev.y - curr.y) < 0.1 && Math.abs(curr.y - next.y) < 0.1;

    if (!collinearX && !collinearY) {
      result.push(curr);
    }
  }
  result.push(pts[pts.length - 1]);
  return result;
}

/**
 * Snap all points in a path to the 20px grid.
 */
export function snapPath(pts: Point[]): Point[] {
  return pts.map(p => ({ x: snap(p.x), y: snap(p.y) }));
}

/**
 * Force orthogonality by ensuring every segment is strictly horizontal or vertical.
 * If a segment is diagonal, it inserts a corner point.
 */
export function ensureOrthogonal(pts: Point[]): Point[] {
  if (pts.length < 2) return pts;
  const result: Point[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const isHoriz = Math.abs(p1.y - p2.y) < 0.1;
    const isVert = Math.abs(p1.x - p2.x) < 0.1;

    if (!isHoriz && !isVert) {
      // Insert a corner (prefer horizontal-first for typical schematic look)
      result.push({ x: p2.x, y: p1.y });
    }
    result.push(p2);
  }
  return simplifyPath(result);
}
