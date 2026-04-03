/**
 * SkeletonRouter.ts — Generate valid orthogonal route skeletons.
 * 
 * Routes between stub exits (NOT raw pin anchors).
 * Uses deterministic pattern-first approach:
 *   1) Straight  2) L-shape  3) Z-shape  4) U-shape  5) A* fallback
 * 
 * HARD RULES:
 * - No body penetration
 * - No diagonal segments
 * - No branch generation
 * - No jump rendering
 * - No beautification
 */
import type { Point, Rect, PinStub, RouteSkeleton, NetId, Obstacle } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';
import { segmentIntersectsRect, getHardRects } from './ObstacleMap';

type SegPair = [Point, Point];

/* ═══════════════════════════════════════════════
   Geometry helpers
   ═══════════════════════════════════════════════ */
function segsCrossAny(segs: SegPair[], rects: Rect[]): boolean {
  return segs.some(([s, e]) => rects.some(r => segmentIntersectsRect(s, e, r)));
}

function removeCollinear(pts: Point[]): Point[] {
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1], cur = pts[i], next = pts[i + 1];
    const sameX = Math.abs(prev.x - cur.x) < 0.5 && Math.abs(cur.x - next.x) < 0.5;
    const sameY = Math.abs(prev.y - cur.y) < 0.5 && Math.abs(cur.y - next.y) < 0.5;
    if (!sameX && !sameY) out.push(cur);
    else if (sameX && sameY) continue;
    else out.push(cur);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function snap(v: number): number { return Math.round(v / C.GRID) * C.GRID; }
function manhattan(a: Point, b: Point): number { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

/* ═══════════════════════════════════════════════
   Pattern routing: Straight / L / Z / U
   ═══════════════════════════════════════════════ */
function tryStraight(a: Point, b: Point, rects: Rect[]): Point[] | null {
  if (Math.abs(a.x - b.x) < 0.5 || Math.abs(a.y - b.y) < 0.5) {
    if (!segsCrossAny([[a, b]], rects)) return [a, b];
  }
  return null;
}

function tryL(a: Point, b: Point, rects: Rect[]): Point[] | null {
  const m1: Point = { x: b.x, y: a.y };
  if (!segsCrossAny([[a, m1], [m1, b]], rects)) return [a, m1, b];
  const m2: Point = { x: a.x, y: b.y };
  if (!segsCrossAny([[a, m2], [m2, b]], rects)) return [a, m2, b];
  return null;
}

function tryZU(a: Point, b: Point, rects: Rect[]): Point[] | null {
  const offsets = [
    -20, 20, -40, 40, -60, 60, -80, 80, -100, 100, 
    -140, 140, -180, 180, -220, 220, -280, 280, -350, 350
  ];
  for (const off of offsets) {
    // U via shifted Y
    const u1: Point = { x: a.x, y: a.y + off };
    const u2: Point = { x: b.x, y: a.y + off };
    if (!segsCrossAny([[a, u1], [u1, u2], [u2, b]], rects)) return [a, u1, u2, b];
    // U via shifted X
    const u3: Point = { x: a.x + off, y: a.y };
    const u4: Point = { x: a.x + off, y: b.y };
    if (!segsCrossAny([[a, u3], [u3, u4], [u4, b]], rects)) return [a, u3, u4, b];
    // Z-center Y
    const zy = (a.y + b.y) / 2 + off;
    const z1: Point = { x: a.x, y: zy };
    const z2: Point = { x: b.x, y: zy };
    if (!segsCrossAny([[a, z1], [z1, z2], [z2, b]], rects)) return [a, z1, z2, b];
    // Z-center X
    const zx = (a.x + b.x) / 2 + off;
    const z3: Point = { x: zx, y: a.y };
    const z4: Point = { x: zx, y: b.y };
    if (!segsCrossAny([[a, z3], [z3, z4], [z4, b]], rects)) return [a, z3, z4, b];
  }
  return null;
}

/* ═══════════════════════════════════════════════
   A* sparse grid fallback
   ═══════════════════════════════════════════════ */
function aStarFallback(a: Point, b: Point, rects: Rect[]): Point[] | null {
  const aSnap: Point = { x: snap(a.x), y: snap(a.y) };
  const bSnap: Point = { x: snap(b.x), y: snap(b.y) };
  
  const xs = new Set<number>([aSnap.x, bSnap.x]);
  const ys = new Set<number>([aSnap.y, bSnap.y]);
  for (const r of rects) {
    xs.add(snap(r.x - C.GRID)); xs.add(snap(r.x + r.w + C.GRID));
    ys.add(snap(r.y - C.GRID)); ys.add(snap(r.y + r.h + C.GRID));
  }
  const xBase = Array.from(xs), yBase = Array.from(ys);
  for (const x of xBase) { xs.add(x - C.GRID); xs.add(x + C.GRID); }
  for (const y of yBase) { ys.add(y - C.GRID); ys.add(y + C.GRID); }
  
  const xArr = Array.from(xs).sort((a, b) => a - b);
  const yArr = Array.from(ys).sort((a, b) => a - b);
  const W = xArr.length, H = yArr.length;
  if (W * H > C.MAX_GRID_CELLS) return null;
  
  const xI = new Map<number, number>(), yI = new Map<number, number>();
  xArr.forEach((v, i) => xI.set(v, i));
  yArr.forEach((v, i) => yI.set(v, i));
  
  const si = xI.get(aSnap.x), sj = yI.get(aSnap.y);
  const ei = xI.get(bSnap.x), ej = yI.get(bSnap.y);
  if (si === undefined || sj === undefined || ei === undefined || ej === undefined) return null;
  
  const total = W * H;
  const blocked = new Uint8Array(total);
  
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const px = xArr[i], py = yArr[j];
    for (const r of rects) {
      if (px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h) { blocked[j * W + i] = 1; break; }
    }
  }
  blocked[sj * W + si] = 0;
  blocked[ej * W + ei] = 0;
  
  const enc = (xi: number, yi: number, d: number) => (yi * W + xi) * 3 + d;
  const sc = total * 3;
  const g = new Float32Array(sc).fill(Infinity);
  const f = new Float32Array(sc).fill(Infinity);
  const fr = new Int32Array(sc).fill(-1);
  const heap: number[] = [];
  
  const push = (s: number) => {
    heap.push(s); let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = (): number => {
    const t = heap[0]; const l = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = l; let i = 0;
      while (true) {
        let s = i; const a = 2 * i + 1, b = 2 * i + 2;
        if (a < heap.length && f[heap[a]] < f[heap[s]]) s = a;
        if (b < heap.length && f[heap[b]] < f[heap[s]]) s = b;
        if (s === i) break; [heap[i], heap[s]] = [heap[s], heap[i]]; i = s;
      }
    }
    return t;
  };
  
  const s0 = enc(si, sj, 0);
  g[s0] = 0; f[s0] = manhattan(aSnap, bSnap); push(s0);
  const DS: Array<[number, number, number]> = [[-1, 0, 1], [1, 0, 1], [0, -1, 2], [0, 1, 2]];
  let found = false, end = -1, it = 0;
  
  while (heap.length > 0 && it++ < C.MAX_ASTAR_ITERATIONS) {
    const c = pop();
    const cd = c % 3, fl = (c - cd) / 3, cx = fl % W, cy = (fl - cx) / W;
    if (cx === ei && cy === ej) { found = true; end = c; break; }
    const cg = g[c];
    for (const [dx, dy, nd] of DS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || nx >= W || ny < 0 || ny >= H || blocked[ny * W + nx]) continue;
      const dist = Math.abs(xArr[cx] - xArr[nx]) + Math.abs(yArr[cy] - yArr[ny]);
      const bend = (cd !== 0 && cd !== nd) ? 600 : 0;
      const tg = cg + dist + bend;
      const ns = enc(nx, ny, nd);
      if (tg < g[ns]) { g[ns] = tg; f[ns] = tg + manhattan({ x: xArr[nx], y: yArr[ny] }, bSnap); fr[ns] = c; push(ns); }
    }
  }
  
  if (!found) return null;
  const pts: Point[] = [];
  let st = end;
  while (st !== -1) { const d = st % 3, fl2 = (st - d) / 3, xi = fl2 % W, yi = (fl2 - xi) / W; pts.unshift({ x: xArr[xi], y: yArr[yi] }); st = fr[st]; }
  
  // Bridge exact endpoints
  const result: Point[] = [];
  if (Math.abs(a.x - pts[0].x) > 0.5 || Math.abs(a.y - pts[0].y) > 0.5) {
    result.push(a);
    if (Math.abs(a.y - pts[0].y) > 0.5 && Math.abs(a.x - pts[0].x) > 0.5) result.push({ x: pts[0].x, y: a.y });
  }
  for (const p of pts) result.push(p);
  const lg = pts[pts.length - 1];
  if (Math.abs(lg.x - b.x) > 0.5 || Math.abs(lg.y - b.y) > 0.5) {
    if (Math.abs(lg.y - b.y) > 0.5 && Math.abs(lg.x - b.x) > 0.5) result.push({ x: b.x, y: lg.y });
    result.push(b);
  }
  return removeCollinear(result);
}

/* ═══════════════════════════════════════════════
   Public API: Route between two stub endpoints
   ═══════════════════════════════════════════════ */
export function routeBetweenStubs(
  stubA: PinStub,
  stubB: PinStub,
  obstacles: Obstacle[],
  edgeId: string,
  netId: NetId
): RouteSkeleton {
  // Routes should avoid all nodes, but need to be able to exit their own node.
  // Pattern routing uses "rects" for intersection checking.
  const rects = getHardRects(obstacles);
  
  const a = stubA.end;
  const b = stubB.end;
  
  // Try patterns in order of simplicity
  let middle: Point[] | null = null;
  middle = tryStraight(a, b, rects);
  if (!middle) middle = tryL(a, b, rects);
  if (!middle) middle = tryZU(a, b, rects);
  if (!middle) middle = aStarFallback(a, b, rects);
  if (!middle) middle = [a, { x: b.x, y: a.y }, b]; // last-resort L
  
  // Assemble: pinA → stubA → middle → stubB → pinB
  const path: Point[] = [];
  const pinA = stubA.start, pinB = stubB.start;
  
  path.push({ ...pinA });
  if (Math.abs(stubA.end.x - pinA.x) > 0.5 || Math.abs(stubA.end.y - pinA.y) > 0.5) {
    path.push({ ...stubA.end });
  }
  for (const p of middle) {
    const last = path[path.length - 1];
    if (Math.abs(p.x - last.x) > 0.5 || Math.abs(p.y - last.y) > 0.5) {
      path.push({ ...p });
    }
  }
  if (Math.abs(stubB.end.x - path[path.length - 1].x) > 0.5 || Math.abs(stubB.end.y - path[path.length - 1].y) > 0.5) {
    path.push({ ...stubB.end });
  }
  if (Math.abs(pinB.x - path[path.length - 1].x) > 0.5 || Math.abs(pinB.y - path[path.length - 1].y) > 0.5) {
    path.push({ ...pinB });
  }
  
  const points = removeCollinear(path);
  
  // Basic validation
  const errors: string[] = [];
  const EPS = 1.5;
  if (Math.abs(points[0].x - pinA.x) > EPS || Math.abs(points[0].y - pinA.y) > EPS) errors.push('Start off pin');
  if (Math.abs(points[points.length - 1].x - pinB.x) > EPS || Math.abs(points[points.length - 1].y - pinB.y) > EPS) errors.push('End off pin');
  for (let i = 0; i < points.length - 1; i++) {
    if (Math.abs(points[i].x - points[i + 1].x) > 0.5 && Math.abs(points[i].y - points[i + 1].y) > 0.5) {
      errors.push(`Seg ${i} diagonal`);
    }
  }
  
  return {
    edgeId, netId, points,
    sourceStub: stubA, targetStub: stubB,
    valid: errors.length === 0, errors,
  };
}
