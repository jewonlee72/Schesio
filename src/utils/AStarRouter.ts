import { Position } from '@xyflow/react';
import { simplifyPath } from '../wiring/utils/PathUtils';

export type Rect = { x: number, y: number, w: number, h: number };
export type Point = { x: number, y: number };
export type Segment = { x1: number, y1: number, x2: number, y2: number, isHoriz: boolean };

/**
 * Heuristic for A* (Manhattan distance)
 */
function heuristic(a: Point, b: Point) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Snap value to strict grid (20px)
 */
function snap(val: number): number {
  return Math.round(val / 20) * 20;
}

/**
 * Check collision with component bodies (Rects)
 */
function checkNodeCollision(p1: Point, p2: Point, obstacles: Rect[]): boolean {
  const minX = Math.min(p1.x, p2.x) + 2;
  const maxX = Math.max(p1.x, p2.x) - 2;
  const minY = Math.min(p1.y, p2.y) + 2;
  const maxY = Math.max(p1.y, p2.y) - 2;

  for (const obs of obstacles) {
    if (maxX < obs.x || minX > obs.x + obs.w || maxY < obs.y || minY > obs.y + obs.h) continue;
    return true;
  }
  return false;
}

/**
 * Check collision with other wires (Segments)
 * Strictly forbids overlapping on the same coordinate.
 */
function checkWireCollision(p1: Point, p2: Point, otherSegments: Segment[]): boolean {
  const isHoriz = Math.abs(p1.y - p2.y) < 0.1;
  const px = p1.x; const py = p1.y;
  const pMinX = Math.min(p1.x, p2.x); const pMaxX = Math.max(p1.x, p2.x);
  const pMinY = Math.min(p1.y, p2.y); const pMaxY = Math.max(p1.y, p2.y);

  for (const other of otherSegments) {
     if (other.isHoriz === isHoriz) {
        if (isHoriz) {
           if (Math.abs(py - other.y1) < 2) {
              const oMinX = Math.min(other.x1, other.x2);
              const oMaxX = Math.max(other.x1, other.x2);
              // Check for ANY segment overlap
              if (pMaxX > oMinX + 2 && pMinX < oMaxX - 2) return true;
           }
        } else {
           if (Math.abs(px - other.x1) < 2) {
              const oMinY = Math.min(other.y1, other.y2);
              const oMaxY = Math.max(other.y1, other.y2);
              // Check for ANY segment overlap
              if (pMaxY > oMinY + 2 && pMinY < oMaxY - 2) return true;
           }
        }
     }
  }
  return false;
}

/**
 * Try clean schematic patterns (L, U, Z shapes)
 */
function getPatternPath(
  source: Point, 
  target: Point, 
  startExit: Point, 
  endExit: Point, 
  obstacles: Rect[],
  otherSegments: Segment[],
  edgeId: string
): Point[] | null {
  let hash = 0;
  for (let i = 0; i < edgeId.length; i++) {
    hash = ((hash << 5) - hash) + edgeId.charCodeAt(i);
    hash |= 0;
  }
  // Standard Bus Staggering: Multiples of 20px
  const laneOffset = (Math.abs(hash) % 5) * 20 - 40; // -40, -20, 0, 20, 40

  const tryPath = (pts: Point[]) => {
    for (let i = 0; i < pts.length - 1; i++) {
      if (checkNodeCollision(pts[i], pts[i+1], obstacles)) return null;
      if (checkWireCollision(pts[i], pts[i+1], otherSegments)) return null;
    }
    return pts;
  };

  // Pattern 1: L-Shape
  let p = tryPath([source, startExit, { x: endExit.x, y: startExit.y }, endExit, target]);
  if (p) return p;
  p = tryPath([source, startExit, { x: startExit.x, y: endExit.y }, endExit, target]);
  if (p) return p;

  // Pattern 2: Z/U-Shape with Staggering
  // Horizontal Channel
  const midY = snap((startExit.y + endExit.y) / 2) + laneOffset;
  p = tryPath([source, startExit, { x: startExit.x, y: midY }, { x: endExit.x, y: midY }, endExit, target]);
  if (p) return p;

  // Vertical Channel
  const midX = snap((startExit.x + endExit.x) / 2) + laneOffset;
  p = tryPath([source, startExit, { x: midX, y: startExit.y }, { x: midX, y: endExit.y }, endExit, target]);
  if (p) return p;

  return null;
}

export function routeAStar(
  source: Point, 
  target: Point, 
  sourcePos: Position | null, 
  targetPos: Position | null, 
  obstacles: Rect[],
  edgeId: string,
  otherSegments: Segment[] = []
): Point[] {
  const PADDING = 20; 
  const EXIT_DIST = 40; // Standardize exit to 2 grid units

  // 1. GRID SNAP
  const s = { x: snap(source.x), y: snap(source.y) };
  const t = { x: snap(target.x), y: snap(target.y) };

  let sExitX = s.x; let sExitY = s.y;
  let tExitX = t.x; let tExitY = t.y;

  if (sourcePos === Position.Left) sExitX -= EXIT_DIST;
  else if (sourcePos === Position.Right) sExitX += EXIT_DIST;
  else if (sourcePos === Position.Top) sExitY -= EXIT_DIST;
  else if (sourcePos === Position.Bottom) sExitY += EXIT_DIST;

  if (targetPos === Position.Left) tExitX -= EXIT_DIST;
  else if (targetPos === Position.Right) tExitX += EXIT_DIST;
  else if (targetPos === Position.Top) tExitY -= EXIT_DIST;
  else if (targetPos === Position.Bottom) tExitY += EXIT_DIST;

  const startExit = { x: snap(sExitX), y: snap(sExitY) };
  const endExit = { x: snap(tExitX), y: snap(tExitY) };

  // 2. PATTERN FIRST (With Absolute Isolation)
  const patternPath = getPatternPath(s, t, startExit, endExit, obstacles, otherSegments, edgeId);
  if (patternPath) return patternPath;

  // 3. FALLBACK: A* on 20px Grid
  const xs = new Set<number>([s.x, t.x, startExit.x, endExit.x]);
  const ys = new Set<number>([s.y, t.y, startExit.y, endExit.y]);
  for (const obs of obstacles) {
    xs.add(snap(obs.x - PADDING));
    xs.add(snap(obs.x + obs.w + PADDING));
    ys.add(snap(obs.y - PADDING));
    ys.add(snap(obs.y + obs.h + PADDING));
  }
  // Coarse offsets only (mult of 20)
  [...xs].forEach(x => { [20, 40, -20, -40].forEach(o => xs.add(x+o)); });
  [...ys].forEach(y => { [20, 40, -20, -40].forEach(o => ys.add(y+o)); });

  const xArr = Array.from(xs).sort((a,b) => a - b);
  const yArr = Array.from(ys).sort((a,b) => a - b);

  const startX = xArr.indexOf(startExit.x);
  const startY = yArr.indexOf(startExit.y);
  const endX = xArr.indexOf(endExit.x);
  const endY = yArr.indexOf(endExit.y);

  if (startX === -1 || startY === -1 || endX === -1 || endY === -1) {
     return [s, startExit, { x: startExit.x, y: endExit.y }, endExit, t];
  }

  const totalNodes = xArr.length * yArr.length;
  const gridBlocked = new Uint8Array(totalNodes);
  const gridPenalty = new Uint16Array(totalNodes);

  for (let yi = 0; yi < yArr.length; yi++) {
    for (let xi = 0; xi < xArr.length; xi++) {
      const idx = yi * xArr.length + xi;
      const px = xArr[xi]; const py = yArr[yi];
      
      for (const obs of obstacles) {
        if (px > obs.x - 2 && px < obs.x + obs.w + 2 && py > obs.y - 2 && py < obs.y + obs.h + 2) {
          gridBlocked[idx] = 1; break;
        }
        if (px > obs.x - PADDING && px < obs.x + obs.w + PADDING && py > obs.y - PADDING && py < obs.y + obs.h + PADDING) {
          gridPenalty[idx] = 500;
        }
      }

      for (const other of otherSegments) {
        if (other.isHoriz && Math.abs(py - other.y1) < 2 && px >= Math.min(other.x1, other.x2) && px <= Math.max(other.x1, other.x2)) {
           gridPenalty[idx] += 1000;
        } else if (!other.isHoriz && Math.abs(px - other.x1) < 2 && py >= Math.min(other.y1, other.y2) && py <= Math.max(other.y1, other.y2)) {
           gridPenalty[idx] += 1000;
        }
      }
    }
  }

  const openSet = new Set<string>();
  const fScore = new Map<string, number>();
  const gScore = new Map<string, number>();
  const cameFrom = new Map<string, string>();

  const startId = `${startX},${startY},0`;
  openSet.add(startId);
  gScore.set(startId, 0);
  fScore.set(startId, heuristic(startExit, endExit));

  let iterations = 0;
  while (openSet.size > 0 && iterations++ < 2500) {
    let currId = ''; let lowestF = Infinity;
    for (const id of openSet) {
      if ((fScore.get(id) || Infinity) < lowestF) { lowestF = fScore.get(id)!; currId = id; }
    }
    const [cx, cy, cDir] = currId.split(',').map(Number);
    if (cx === endX && cy === endY) {
      const path: Point[] = []; let c = currId;
      while (cameFrom.has(c)) {
        const [px, py] = c.split(',').map(Number);
        path.unshift({ x: xArr[px], y: yArr[py] });
        c = cameFrom.get(c)!;
      }
      return simplifyPath([s, startExit, ...path, t]);
    }
    openSet.delete(currId);
    for (const [nx, ny, nDir] of [[cx-1, cy, 1], [cx+1, cy, 1], [cx, cy-1, 2], [cx, cy+1, 2]]) {
      if (nx < 0 || nx >= xArr.length || ny < 0 || ny >= yArr.length) continue;
      const nIdx = ny * xArr.length + nx;
      if (gridBlocked[nIdx]) continue;
      const nId = `${nx},${ny},${nDir}`;
      const penalty = ((cDir !== 0 && cDir !== nDir) ? 1000 : 0) + gridPenalty[nIdx];
      const tentativeG = (gScore.get(currId) || 0) + Math.abs(xArr[cx]-xArr[nx]) + Math.abs(yArr[cy]-yArr[ny]) + penalty;
      if (tentativeG < (gScore.get(nId) || Infinity)) {
        cameFrom.set(nId, currId); gScore.set(nId, tentativeG);
        fScore.set(nId, tentativeG + heuristic({x:xArr[nx],y:yArr[ny]}, endExit));
        openSet.add(nId);
      }
    }
  }
  return [s, startExit, { x: startExit.x, y: endExit.y }, endExit, t];
}
