import type { Node, Edge } from '@xyflow/react';
import { Position } from '@xyflow/react';

/* ═══════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════ */
export type Point   = { x: number; y: number };
export type Rect    = { x: number; y: number; w: number; h: number };
export type Segment = { x1: number; y1: number; x2: number; y2: number; isHoriz: boolean; edgeId: string };

export interface RouteResult {
  polyline: string;
  points: Point[];
  jumps: Array<{ x: number; y: number; dir: number }>;
  valid: boolean;
  errors: string[];
}

/* ═══════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════ */
const GRID          = 20;
const CLEARANCE     = 20;
const BASE_STUB     = 40;   // minimum stub length
const LANE_SPACE    = 12;   // spacing per adjacent pin
// FANOUT_DEPTH enforced via staggered stub lengths
const MAX_ITER      = 5000;
const MAX_GRID_SIZE = 50000;

/* ═══════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════ */
function snap(v: number): number { return Math.round(v / GRID) * GRID; }
function manhattan(a: Point, b: Point): number { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

function segIntersectsRect(p1: Point, p2: Point, r: Rect): boolean {
  const M = 2;
  const minX = Math.min(p1.x, p2.x), maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y), maxY = Math.max(p1.y, p2.y);
  if (maxX < r.x + M || minX > r.x + r.w - M || maxY < r.y + M || minY > r.y + r.h - M) return false;
  return true;
}

function segsCrossAny(segs: [Point, Point][], obstacles: Rect[]): boolean {
  return segs.some(([s, e]) => obstacles.some(r => segIntersectsRect(s, e, r)));
}

function removeCollinear(pts: Point[]): Point[] {
  if (pts.length <= 2) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1], cur = pts[i], next = pts[i + 1];
    const sameX = Math.abs(prev.x - cur.x) < 0.5 && Math.abs(cur.x - next.x) < 0.5;
    const sameY = Math.abs(prev.y - cur.y) < 0.5 && Math.abs(cur.y - next.y) < 0.5;
    if (!(sameX || sameY)) out.push(cur);
    else if (!sameX && !sameY) out.push(cur);
    else if (sameX && sameY) continue;
    else out.push(cur);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* ═══════════════════════════════════════════════
   Staggered stub: prevents adjacent pin merging
   
   Each pin on the same component side gets a different
   stub length, so their stub endpoints fan out.
   ═══════════════════════════════════════════════ */
function computeStubEnd(pin: Point, side: Position, stubLen: number): Point {
  switch (side) {
    case Position.Left:   return { x: pin.x - stubLen, y: pin.y };
    case Position.Right:  return { x: pin.x + stubLen, y: pin.y };
    case Position.Top:    return { x: pin.x, y: pin.y - stubLen };
    case Position.Bottom: return { x: pin.x, y: pin.y + stubLen };
    default:              return { ...pin };
  }
}

/* ═══════════════════════════════════════════════
   Pattern-first routing (L / U / Z shapes)
   ═══════════════════════════════════════════════ */
function tryLShape(a: Point, b: Point, obstacles: Rect[]): Point[] | null {
  const mid1: Point = { x: b.x, y: a.y };
  if (!segsCrossAny([[a, mid1], [mid1, b]], obstacles)) return [a, mid1, b];
  const mid2: Point = { x: a.x, y: b.y };
  if (!segsCrossAny([[a, mid2], [mid2, b]], obstacles)) return [a, mid2, b];
  return null;
}

function tryUZShapes(a: Point, b: Point, obstacles: Rect[]): Point[] | null {
  const offsets = [-40, 40, -60, 60, -80, 80, -100, 100, -140, 140, -180, 180, -220, 220];
  for (const off of offsets) {
    // U via shifted Y
    const u1: Point = { x: a.x, y: a.y + off };
    const u2: Point = { x: b.x, y: a.y + off };
    if (!segsCrossAny([[a,u1],[u1,u2],[u2,b]], obstacles)) return [a, u1, u2, b];
    // U via shifted X
    const u3: Point = { x: a.x + off, y: a.y };
    const u4: Point = { x: a.x + off, y: b.y };
    if (!segsCrossAny([[a,u3],[u3,u4],[u4,b]], obstacles)) return [a, u3, u4, b];
    // Z via shifted Y
    const midY = (a.y + b.y) / 2 + off;
    const z1: Point = { x: a.x, y: midY };
    const z2: Point = { x: b.x, y: midY };
    if (!segsCrossAny([[a,z1],[z1,z2],[z2,b]], obstacles)) return [a, z1, z2, b];
    // Z via shifted X
    const midX = (a.x + b.x) / 2 + off;
    const z3: Point = { x: midX, y: a.y };
    const z4: Point = { x: midX, y: b.y };
    if (!segsCrossAny([[a,z3],[z3,z4],[z4,b]], obstacles)) return [a, z3, z4, b];
  }
  return null;
}

/* ═══════════════════════════════════════════════
   A* fallback router
   ═══════════════════════════════════════════════ */
function aStarRoute(a: Point, b: Point, obstacles: Rect[], existingSegs: Segment[]): Point[] | null {
  const aSnap: Point = { x: snap(a.x), y: snap(a.y) };
  const bSnap: Point = { x: snap(b.x), y: snap(b.y) };
  
  const xs = new Set<number>([aSnap.x, bSnap.x]);
  const ys = new Set<number>([aSnap.y, bSnap.y]);
  for (const o of obstacles) {
    xs.add(snap(o.x - GRID)); xs.add(snap(o.x + o.w + GRID));
    ys.add(snap(o.y - GRID)); ys.add(snap(o.y + o.h + GRID));
  }
  const xBase = Array.from(xs), yBase = Array.from(ys);
  for (const x of xBase) { xs.add(x-GRID); xs.add(x+GRID); }
  for (const y of yBase) { ys.add(y-GRID); ys.add(y+GRID); }
  
  const xArr = Array.from(xs).sort((a,b) => a-b);
  const yArr = Array.from(ys).sort((a,b) => a-b);
  const W = xArr.length, H = yArr.length;
  if (W * H > MAX_GRID_SIZE) return null;
  
  const xI = new Map<number,number>(), yI = new Map<number,number>();
  xArr.forEach((v,i) => xI.set(v,i));
  yArr.forEach((v,i) => yI.set(v,i));
  
  const si = xI.get(aSnap.x), sj = yI.get(aSnap.y);
  const ei = xI.get(bSnap.x), ej = yI.get(bSnap.y);
  if (si===undefined||sj===undefined||ei===undefined||ej===undefined) return null;
  
  const total = W*H;
  const blocked = new Uint8Array(total);
  const pen = new Uint16Array(total);
  
  for (let j=0; j<H; j++) for (let i=0; i<W; i++) {
    const idx = j*W+i; const px=xArr[i], py=yArr[j];
    for (const o of obstacles) { if (px>o.x && px<o.x+o.w && py>o.y && py<o.y+o.h) { blocked[idx]=1; break; } }
    for (const seg of existingSegs) {
      if (seg.isHoriz && Math.abs(py-seg.y1)<2 && px>=Math.min(seg.x1,seg.x2)-1 && px<=Math.max(seg.x1,seg.x2)+1) pen[idx]+=400;
      else if (!seg.isHoriz && Math.abs(px-seg.x1)<2 && py>=Math.min(seg.y1,seg.y2)-1 && py<=Math.max(seg.y1,seg.y2)+1) pen[idx]+=400;
    }
  }
  blocked[sj*W+si]=0; blocked[ej*W+ei]=0;
  
  const enc = (xi:number,yi:number,d:number) => (yi*W+xi)*3+d;
  const sc = total*3;
  const g = new Float32Array(sc).fill(Infinity);
  const f = new Float32Array(sc).fill(Infinity);
  const fr = new Int32Array(sc).fill(-1);
  const heap: number[] = [];
  const push = (s:number) => { heap.push(s); let i=heap.length-1; while(i>0){const p=(i-1)>>1;if(f[heap[p]]<=f[heap[i]])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;} };
  const pop = (): number => { const t=heap[0]; const l=heap.pop()!; if(heap.length>0){heap[0]=l;let i=0;while(true){let s=i;const a=2*i+1,b=2*i+2;if(a<heap.length&&f[heap[a]]<f[heap[s]])s=a;if(b<heap.length&&f[heap[b]]<f[heap[s]])s=b;if(s===i)break;[heap[i],heap[s]]=[heap[s],heap[i]];i=s;}} return t; };
  
  const s0=enc(si,sj,0); g[s0]=0; f[s0]=manhattan(aSnap,bSnap); push(s0);
  const DS:Array<[number,number,number]>=[[-1,0,1],[1,0,1],[0,-1,2],[0,1,2]];
  let found=false, end=-1, it=0;
  while(heap.length>0&&it++<MAX_ITER){
    const c=pop(); const cd=c%3,fl=(c-cd)/3,cx=fl%W,cy=(fl-cx)/W;
    if(cx===ei&&cy===ej){found=true;end=c;break;}
    const cg=g[c];
    for(const[dx,dy,nd] of DS){
      const nx=cx+dx,ny=cy+dy;
      if(nx<0||nx>=W||ny<0||ny>=H||blocked[ny*W+nx])continue;
      const dist=Math.abs(xArr[cx]-xArr[nx])+Math.abs(yArr[cy]-yArr[ny]);
      const bend=(cd!==0&&cd!==nd)?600:0;
      const tg=cg+dist+bend+pen[ny*W+nx];
      const ns=enc(nx,ny,nd);
      if(tg<g[ns]){g[ns]=tg;f[ns]=tg+manhattan({x:xArr[nx],y:yArr[ny]},bSnap);fr[ns]=c;push(ns);}
    }
  }
  if(!found) return null;
  
  const pts:Point[]=[]; let st=end;
  while(st!==-1){const d=st%3,fl2=(st-d)/3,xi=fl2%W,yi=(fl2-xi)/W;pts.unshift({x:xArr[xi],y:yArr[yi]});st=fr[st];}
  
  // Bridge snap-to-exact endpoints
  const result:Point[]=[];
  if(Math.abs(a.x-pts[0].x)>0.5||Math.abs(a.y-pts[0].y)>0.5){
    result.push(a);
    if(Math.abs(a.y-pts[0].y)>0.5&&Math.abs(a.x-pts[0].x)>0.5) result.push({x:pts[0].x,y:a.y});
  }
  for(const p of pts) result.push(p);
  const lg=pts[pts.length-1];
  if(Math.abs(lg.x-b.x)>0.5||Math.abs(lg.y-b.y)>0.5){
    if(Math.abs(lg.y-b.y)>0.5&&Math.abs(lg.x-b.x)>0.5) result.push({x:b.x,y:lg.y});
    result.push(b);
  }
  return removeCollinear(result);
}

/* ═══════════════════════════════════════════════
   Route one edge with staggered pin stubs
   ═══════════════════════════════════════════════ */
function routeEdge(
  pinA: Point, pinB: Point,
  sideA: Position | null, sideB: Position | null,
  stubLenA: number, stubLenB: number,
  obstacles: Rect[],
  existingSegs: Segment[]
): Point[] {
  let stubA = sideA ? computeStubEnd(pinA, sideA, stubLenA) : { ...pinA };
  let stubB = sideB ? computeStubEnd(pinB, sideB, stubLenB) : { ...pinB };
  
  // Extend stubs if they land inside any obstacle (iterate until clear)
  if (sideA) {
    let ext = 0;
    while (obstacles.some(r => r.x < stubA.x && stubA.x < r.x + r.w && r.y < stubA.y && stubA.y < r.y + r.h) && ext < 200) {
      ext += GRID;
      stubA = computeStubEnd(pinA, sideA, stubLenA + ext);
    }
  }
  if (sideB) {
    let ext = 0;
    while (obstacles.some(r => r.x < stubB.x && stubB.x < r.x + r.w && r.y < stubB.y && stubB.y < r.y + r.h) && ext < 200) {
      ext += GRID;
      stubB = computeStubEnd(pinB, sideB, stubLenB + ext);
    }
  }
  
  // Route between stub endpoints
  let middle: Point[] | null = null;
  middle = tryLShape(stubA, stubB, obstacles);
  if (!middle) middle = tryUZShapes(stubA, stubB, obstacles);
  if (!middle) middle = aStarRoute(stubA, stubB, obstacles, existingSegs);
  if (!middle) middle = [stubA, { x: stubB.x, y: stubA.y }, stubB]; // fallback L
  
  // Assemble: pin → stub → middle → stub → pin
  const path: Point[] = [];
  path.push({ x: pinA.x, y: pinA.y });
  if (sideA && (Math.abs(stubA.x-pinA.x)>0.5||Math.abs(stubA.y-pinA.y)>0.5)) path.push({x:stubA.x,y:stubA.y});
  for (const p of middle) {
    const last = path[path.length-1];
    if (Math.abs(p.x-last.x)>0.5||Math.abs(p.y-last.y)>0.5) path.push({x:p.x,y:p.y});
  }
  if (sideB && (Math.abs(stubB.x-pinB.x)>0.5||Math.abs(stubB.y-pinB.y)>0.5)) {
    const last = path[path.length-1];
    if (Math.abs(stubB.x-last.x)>0.5||Math.abs(stubB.y-last.y)>0.5) path.push({x:stubB.x,y:stubB.y});
  }
  const last = path[path.length-1];
  if (Math.abs(pinB.x-last.x)>0.5||Math.abs(pinB.y-last.y)>0.5) path.push({x:pinB.x,y:pinB.y});
  
  return removeCollinear(path);
}

/* ═══════════════════════════════════════════════
   Validation
   ═══════════════════════════════════════════════ */
function validateRoute(
  path: Point[], pinA: Point, pinB: Point,
  _sideA: Position|null, _sideB: Position|null,
  obstacles: Rect[]
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const EPS = 1.5;
  if (path.length < 2) { errors.push('Path < 2 points'); return { valid:false, errors }; }
  const first=path[0], last=path[path.length-1];
  if (Math.abs(first.x-pinA.x)>EPS||Math.abs(first.y-pinA.y)>EPS) errors.push(`Start != pinA`);
  if (Math.abs(last.x-pinB.x)>EPS||Math.abs(last.y-pinB.y)>EPS) errors.push(`End != pinB`);
  for (let i=0;i<path.length-1;i++){
    const dx=Math.abs(path[i].x-path[i+1].x), dy=Math.abs(path[i].y-path[i+1].y);
    if (dx>0.5&&dy>0.5) errors.push(`Seg ${i} diagonal`);
  }
  // Body penetration check: skip first 2 and last 2 segments (pin stub zones)
  // Stubs naturally cross their own component's inflated obstacle
  const startSeg = Math.min(2, path.length - 2);
  const endSeg = Math.max(0, path.length - 3);
  for (let i=startSeg; i<=endSeg; i++){
    for (const obs of obstacles) { if (segIntersectsRect(path[i],path[i+1],obs)) { errors.push(`Seg ${i} crosses obstacle`); break; } }
  }
  return { valid: errors.length===0, errors };
}

/* ═══════════════════════════════════════════════
   Jump detection (decorative, separate from path)
   ═══════════════════════════════════════════════ */
function detectJumps(
  edgeId: string, path: Point[], allSegs: Segment[], nodes: Node[]
): RouteResult['jumps'] {
  const jumps: RouteResult['jumps'] = [];
  for (let i=0;i<path.length-1;i++){
    const p1=path[i],p2=path[i+1];
    if (Math.abs(p1.y-p2.y)>0.5) continue; // only horiz segments
    const minX=Math.min(p1.x,p2.x), maxX=Math.max(p1.x,p2.x);
    for (const other of allSegs){
      if(other.edgeId===edgeId||other.isHoriz) continue;
      const oMinY=Math.min(other.y1,other.y2), oMaxY=Math.max(other.y1,other.y2);
      if(other.x1>minX+3&&other.x1<maxX-3&&p1.y>oMinY+3&&p1.y<oMaxY-3){
        const isJunction=nodes.some(n=>n.type==='waypoint'&&Math.abs(n.position.x-other.x1)<8&&Math.abs(n.position.y-p1.y)<8);
        if(!isJunction) jumps.push({x:other.x1,y:p1.y,dir:p2.x>p1.x?1:-1});
      }
    }
  }
  return jumps;
}

function buildPolyline(pts: Point[]): string {
  if(pts.length===0) return '';
  let d=`M ${pts[0].x} ${pts[0].y}`;
  for(let i=1;i<pts.length;i++) d+=` L ${pts[i].x} ${pts[i].y}`;
  return d;
}

/* ═══════════════════════════════════════════════
   PUBLIC API
   ═══════════════════════════════════════════════ */
export function computeGlobalRoutes(
  nodes: Node[], edges: Edge[], isDragging: boolean
): Record<string, RouteResult> {
  if (isDragging || edges.length === 0) return {};
  const result: Record<string, RouteResult> = {};

  try {
    // Obstacles: ALL non-waypoint components, inflated
    const obstacles: Rect[] = nodes
      .filter(n => n.type !== 'waypoint')
      .map(n => ({
        x: n.position.x - CLEARANCE,
        y: n.position.y - CLEARANCE,
        w: (n.measured?.width || 100) + 2 * CLEARANCE,
        h: (n.measured?.height || 80) + 2 * CLEARANCE,
      }));

    /* ═══ Phase 0: Compute staggered stub lengths ═══
       Group edges by source/target node and side.
       Adjacent pins on the same side get incrementally longer stubs.
       This prevents the shared-vertical-spine problem. */
    const stubLengths = new Map<string, number>(); // key: "edgeId:src" or "edgeId:tgt"

    interface PinGroup {
      edgeId: string;
      isSource: boolean;
      pin: Point;
      side: Position;
    }

    const nodeGroups = new Map<string, PinGroup[]>();

    for (const edge of edges) {
      if (!edge.data?.startPos || !edge.data?.endPos) continue;
      const sp = edge.data.startPos as { x: number; y: number; position: Position };
      const tp = edge.data.endPos as { x: number; y: number; position: Position };
      const srcWpt = edge.data.sourceIsWaypoint === true;
      const tgtWpt = edge.data.targetIsWaypoint === true;

      if (!srcWpt) {
        const nodeId = edge.source || 'unknown';
        if (!nodeGroups.has(nodeId)) nodeGroups.set(nodeId, []);
        nodeGroups.get(nodeId)!.push({ edgeId: edge.id, isSource: true, pin: { x: sp.x, y: sp.y }, side: sp.position });
      }
      if (!tgtWpt) {
        const nodeId = edge.target || 'unknown';
        if (!nodeGroups.has(nodeId)) nodeGroups.set(nodeId, []);
        nodeGroups.get(nodeId)!.push({ edgeId: edge.id, isSource: false, pin: { x: tp.x, y: tp.y }, side: tp.position });
      }
    }

    // For each node, sort pins per side and assign staggered stubs
    for (const [, pins] of nodeGroups) {
      const bySide = new Map<Position, PinGroup[]>();
      for (const p of pins) {
        if (!bySide.has(p.side)) bySide.set(p.side, []);
        bySide.get(p.side)!.push(p);
      }
      for (const [side, sidePins] of bySide) {
        // Sort by coordinate for deterministic lane assignment
        if (side === Position.Left || side === Position.Right) {
          sidePins.sort((a, b) => a.pin.y - b.pin.y);
        } else {
          sidePins.sort((a, b) => a.pin.x - b.pin.x);
        }
        for (let i = 0; i < sidePins.length; i++) {
          const key = `${sidePins[i].edgeId}:${sidePins[i].isSource ? 'src' : 'tgt'}`;
          stubLengths.set(key, BASE_STUB + i * LANE_SPACE);
        }
      }
    }

    /* ═══ Phase 1: Route each edge ═══ */
    const allPaths: Record<string, Point[]> = {};
    const globalSegs: Segment[] = [];

    for (const edge of edges) {
      if (!edge.data?.startPos || !edge.data?.endPos) continue;
      const sp = edge.data.startPos as { x: number; y: number; position: Position };
      const tp = edge.data.endPos as { x: number; y: number; position: Position };
      const srcWpt = edge.data.sourceIsWaypoint === true;
      const tgtWpt = edge.data.targetIsWaypoint === true;

      const srcStub = stubLengths.get(`${edge.id}:src`) || BASE_STUB;
      const tgtStub = stubLengths.get(`${edge.id}:tgt`) || BASE_STUB;

      const pts = routeEdge(
        { x: sp.x, y: sp.y }, { x: tp.x, y: tp.y },
        srcWpt ? null : sp.position, tgtWpt ? null : tp.position,
        srcStub, tgtStub,
        obstacles, globalSegs
      );

      allPaths[edge.id] = pts;
      for (let i=0;i<pts.length-1;i++){
        globalSegs.push({
          x1:pts[i].x,y1:pts[i].y,x2:pts[i+1].x,y2:pts[i+1].y,
          isHoriz:Math.abs(pts[i].y-pts[i+1].y)<0.5, edgeId:edge.id
        });
      }
    }

    /* ═══ Phase 2: Crossing detection ═══ */
    const finalSegs: Segment[] = [];
    for (const [eid,pts] of Object.entries(allPaths)){
      for(let i=0;i<pts.length-1;i++){
        finalSegs.push({x1:pts[i].x,y1:pts[i].y,x2:pts[i+1].x,y2:pts[i+1].y,isHoriz:Math.abs(pts[i].y-pts[i+1].y)<0.5,edgeId:eid});
      }
    }

    /* ═══ Phase 3: Validate and build results ═══ */
    for (const edge of edges) {
      const pts = allPaths[edge.id];
      if (!pts) continue;
      const sp = edge.data!.startPos as { x:number;y:number;position:Position };
      const tp = edge.data!.endPos as { x:number;y:number;position:Position };
      const srcWpt = edge.data!.sourceIsWaypoint === true;
      const tgtWpt = edge.data!.targetIsWaypoint === true;

      const v = validateRoute(pts,{x:sp.x,y:sp.y},{x:tp.x,y:tp.y},srcWpt?null:sp.position,tgtWpt?null:tp.position,obstacles);
      if (!v.valid) console.warn(`[Router] Edge ${edge.id} INVALID:`, v.errors);

      const jumps = detectJumps(edge.id, pts, finalSegs, nodes);
      result[edge.id] = { polyline: buildPolyline(pts), points: pts, jumps, valid: v.valid, errors: v.errors };
    }
  } catch (err) {
    console.error('[RoutingEngine] Fatal:', err);
  }

  return result;
}

/* ═══════════════════════════════════════════════
   Exported regression test API
   ═══════════════════════════════════════════════ */
export function runRegressionTests(): Array<{ name: string; pass: boolean; errors: string[] }> {
  const results: Array<{ name: string; pass: boolean; errors: string[] }> = [];

  // Scene A: MCU right-side adjacent pins (PWM, VCC, GND) → Servo
  {
    const nodes: Node[] = [
      { id: 'mcu', type: 'generic', position: { x: 100, y: 100 }, data: { label: 'MCU' }, measured: { width: 160, height: 200 } },
      { id: 'servo', type: 'servo', position: { x: 500, y: 120 }, data: { label: 'Servo' }, measured: { width: 120, height: 80 } },
    ] as any;
    const edges: Edge[] = [
      { id: 'e1', source: 'mcu', target: 'servo', data: {
        startPos: { x: 260, y: 132, position: Position.Right }, // MCU pin 1 (top-right)
        endPos: { x: 500, y: 148, position: Position.Left },     // Servo PWM
        sourceIsWaypoint: false, targetIsWaypoint: false,
      }},
      { id: 'e2', source: 'mcu', target: 'servo', data: {
        startPos: { x: 260, y: 148, position: Position.Right }, // MCU pin 2
        endPos: { x: 500, y: 164, position: Position.Left },     // Servo VCC
        sourceIsWaypoint: false, targetIsWaypoint: false,
      }},
      { id: 'e3', source: 'mcu', target: 'servo', data: {
        startPos: { x: 260, y: 164, position: Position.Right }, // MCU pin 3
        endPos: { x: 500, y: 180, position: Position.Left },     // Servo GND
        sourceIsWaypoint: false, targetIsWaypoint: false,
      }},
    ] as any;

    const routes = computeGlobalRoutes(nodes, edges, false);
    const errors: string[] = [];

    // Check: no two wires should share a vertical segment longer than 5px
    const allPts = Object.values(routes).map(r => r.points);
    for (let i = 0; i < allPts.length; i++) {
      for (let j = i + 1; j < allPts.length; j++) {
        for (let si = 0; si < allPts[i].length - 1; si++) {
          for (let sj = 0; sj < allPts[j].length - 1; sj++) {
            const a1 = allPts[i][si], a2 = allPts[i][si+1];
            const b1 = allPts[j][sj], b2 = allPts[j][sj+1];
            const aV = Math.abs(a1.x - a2.x) < 0.5;
            const bV = Math.abs(b1.x - b2.x) < 0.5;
            if (aV && bV && Math.abs(a1.x - b1.x) < 2) {
              const aMinY = Math.min(a1.y, a2.y), aMaxY = Math.max(a1.y, a2.y);
              const bMinY = Math.min(b1.y, b2.y), bMaxY = Math.max(b1.y, b2.y);
              const overlap = Math.min(aMaxY, bMaxY) - Math.max(aMinY, bMinY);
              if (overlap > 5) errors.push(`Wires ${i} and ${j} share vertical line at x=${a1.x.toFixed(0)} for ${overlap.toFixed(0)}px (looks like short)`);
            }
          }
        }
      }
    }
    // Check: all routes valid
    for (const [eid, r] of Object.entries(routes)) {
      if (!r.valid) errors.push(`Edge ${eid}: ${r.errors.join(', ')}`);
    }
    // Check: stub endpoints are unique per side
    const srcStubs = Object.values(routes).map(r => r.points[1]); // second point = stub end
    for (let i = 0; i < srcStubs.length; i++) for (let j = i+1; j < srcStubs.length; j++) {
      if (Math.abs(srcStubs[i].x - srcStubs[j].x) < 2 && Math.abs(srcStubs[i].y - srcStubs[j].y) < 2) {
        errors.push(`Stubs ${i} and ${j} overlap at (${srcStubs[i].x},${srcStubs[i].y}) — will look like a short`);
      }
    }

    results.push({ name: 'Scene A: MCU → Servo adjacent pins (PWM/VCC/GND)', pass: errors.length === 0, errors });
  }

  // Scene B: Body clearance stress
  {
    const nodes: Node[] = [
      { id: 'n1', type: 'generic', position: { x: 100, y: 100 }, data: { label: 'A' }, measured: { width: 120, height: 100 } },
      { id: 'n2', type: 'generic', position: { x: 400, y: 100 }, data: { label: 'B' }, measured: { width: 120, height: 100 } },
      { id: 'blocker', type: 'generic', position: { x: 250, y: 80 }, data: { label: 'Blocker' }, measured: { width: 100, height: 140 } },
    ] as any;
    const edges: Edge[] = [
      { id: 'e1', source: 'n1', target: 'n2', data: {
        startPos: { x: 220, y: 150, position: Position.Right },
        endPos: { x: 400, y: 150, position: Position.Left },
        sourceIsWaypoint: false, targetIsWaypoint: false,
      }},
    ] as any;

    const routes = computeGlobalRoutes(nodes, edges, false);
    const errors: string[] = [];
    for (const [eid, r] of Object.entries(routes)) {
      if (!r.valid) errors.push(`Edge ${eid}: ${r.errors.join(', ')}`);
    }
    results.push({ name: 'Scene B: Body clearance with blocker', pass: errors.length === 0, errors });
  }

  // Scene C: Dense parallel wires (4 adjacent pins, same side)
  {
    const nodes: Node[] = [
      { id: 'src', type: 'generic', position: { x: 100, y: 100 }, data: { label: 'SRC' }, measured: { width: 100, height: 120 } },
      { id: 'dst', type: 'generic', position: { x: 400, y: 100 }, data: { label: 'DST' }, measured: { width: 100, height: 120 } },
    ] as any;
    const edges: Edge[] = [];
    for (let i = 0; i < 4; i++) {
      edges.push({
        id: `e${i}`, source: 'src', target: 'dst', data: {
          startPos: { x: 200, y: 132 + i * 16, position: Position.Right },
          endPos: { x: 400, y: 132 + i * 16, position: Position.Left },
          sourceIsWaypoint: false, targetIsWaypoint: false,
        }
      } as any);
    }

    const routes = computeGlobalRoutes(nodes, edges, false);
    const errors: string[] = [];
    // Shared vertical line check
    const allPts = Object.values(routes).map(r => r.points);
    for (let i = 0; i < allPts.length; i++) for (let j = i+1; j < allPts.length; j++) {
      for (let si = 0; si < allPts[i].length-1; si++) for (let sj = 0; sj < allPts[j].length-1; sj++) {
        const a1=allPts[i][si],a2=allPts[i][si+1],b1=allPts[j][sj],b2=allPts[j][sj+1];
        if(Math.abs(a1.x-a2.x)<0.5&&Math.abs(b1.x-b2.x)<0.5&&Math.abs(a1.x-b1.x)<2){
          const overlap = Math.min(Math.max(a1.y,a2.y),Math.max(b1.y,b2.y))-Math.max(Math.min(a1.y,a2.y),Math.min(b1.y,b2.y));
          if(overlap>5) errors.push(`Dense wires ${i},${j} share vert spine`);
        }
      }
    }
    for (const [eid,r] of Object.entries(routes)) if(!r.valid) errors.push(`Edge ${eid}: ${r.errors.join(', ')}`);
    results.push({ name: 'Scene C: Dense parallel (4 adjacent pins)', pass: errors.length === 0, errors });
  }

  // Scene D: Crossing detection (2 perpendicular wires)
  {
    const nodes: Node[] = [
      { id: 'a1', type: 'generic', position: { x: 100, y: 200 }, data: { label: 'A1' }, measured: { width: 80, height: 60 } },
      { id: 'a2', type: 'generic', position: { x: 500, y: 200 }, data: { label: 'A2' }, measured: { width: 80, height: 60 } },
      { id: 'b1', type: 'generic', position: { x: 300, y: 50 }, data: { label: 'B1' }, measured: { width: 80, height: 60 } },
      { id: 'b2', type: 'generic', position: { x: 300, y: 400 }, data: { label: 'B2' }, measured: { width: 80, height: 60 } },
    ] as any;
    const edges: Edge[] = [
      { id: 'h1', source: 'a1', target: 'a2', data: {
        startPos: { x: 180, y: 230, position: Position.Right },
        endPos: { x: 500, y: 230, position: Position.Left },
        sourceIsWaypoint: false, targetIsWaypoint: false,
      }},
      { id: 'v1', source: 'b1', target: 'b2', data: {
        startPos: { x: 340, y: 110, position: Position.Bottom },
        endPos: { x: 340, y: 400, position: Position.Top },
        sourceIsWaypoint: false, targetIsWaypoint: false,
      }},
    ] as any;

    const routes = computeGlobalRoutes(nodes, edges, false);
    const errors: string[] = [];
    for (const [eid, r] of Object.entries(routes)) {
      if (!r.valid) errors.push(`Edge ${eid}: ${r.errors.join(', ')}`);
    }
    // Check jump detection: horizontal wire should detect a jump where vertical wire crosses
    const hRoute = routes['h1'];
    if (hRoute && hRoute.jumps.length === 0) {
      errors.push('Horizontal wire should detect a jump at the vertical wire crossing');
    }
    results.push({ name: 'Scene D: Crossing with jump detection', pass: errors.length === 0, errors });
  }

  // Scene E: Body-clearance stress (wire must go around a tight gap)
  {
    const nodes: Node[] = [
      { id: 'left', type: 'generic', position: { x: 50, y: 150 }, data: { label: 'L' }, measured: { width: 80, height: 60 } },
      { id: 'right', type: 'generic', position: { x: 450, y: 150 }, data: { label: 'R' }, measured: { width: 80, height: 60 } },
      { id: 'top', type: 'generic', position: { x: 200, y: 50 }, data: { label: 'T' }, measured: { width: 180, height: 60 } },
      { id: 'bot', type: 'generic', position: { x: 200, y: 240 }, data: { label: 'B' }, measured: { width: 180, height: 60 } },
    ] as any;
    const edges: Edge[] = [
      { id: 'e1', source: 'left', target: 'right', data: {
        startPos: { x: 130, y: 180, position: Position.Right },
        endPos: { x: 450, y: 180, position: Position.Left },
        sourceIsWaypoint: false, targetIsWaypoint: false,
      }},
    ] as any;

    const routes = computeGlobalRoutes(nodes, edges, false);
    const errors: string[] = [];
    for (const [eid, r] of Object.entries(routes)) {
      if (!r.valid) errors.push(`Edge ${eid}: ${r.errors.join(', ')}`);
      // Verify the wire doesn't pass through either T or B obstacles
      if (r.valid) {
        for (let i = 0; i < r.points.length - 1; i++) {
          // Check against T (200-20, 50-20, 180+40, 60+40) and B (200-20, 240-20, 180+40, 60+40)
          const tRect = { x: 180, y: 30, w: 220, h: 100 };
          const bRect = { x: 180, y: 220, w: 220, h: 100 };
          if (i >= 2 && i < r.points.length - 3) { // skip stub zones
            if (segIntersectsRect(r.points[i], r.points[i+1], tRect)) errors.push(`Seg ${i} enters top blocker zone`);
            if (segIntersectsRect(r.points[i], r.points[i+1], bRect)) errors.push(`Seg ${i} enters bottom blocker zone`);
          }
        }
      }
    }
    results.push({ name: 'Scene E: Body clearance stress (tight gap)', pass: errors.length === 0, errors });
  }

  return results;
}
