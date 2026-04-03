/**
 * RegressionScenes.ts — Deterministic regression scene definitions.
 * 
 * Required scenes A-H covering:
 * A. Stacked servo modules with adjacent PWM/VCC/GND
 * B. RGB LED + sensor mixed local zone
 * C. Motor driver to dual motors multi-wire parallel corridor
 * D. Dense MCU pin bank fanout
 * E. Non-connected crossing stress with elegant jumps
 * F. Body-hugging stress near component edges
 * G. Selective local beautify (preserved locked routes)
 * H. Route stability (manual overrides preservation)
 */
import type { Node, Edge } from '@xyflow/react';
import { Position } from '@xyflow/react';

export interface RegressionScene {
  name: string;
  description: string;
  nodes: Node[];
  edges: Edge[];
  assertions: AssertionFn[];
}

export type AssertionFn = (result: any) => { pass: boolean; error: string };

function mkNode(id: string, x: number, y: number, w: number, h: number, type = 'generic', label = id): Node {
  return { id, type, position: { x, y }, data: { label }, measured: { width: w, height: h } } as any;
}

function mkEdge(id: string, src: string, tgt: string, sx: number, sy: number, sPos: Position, tx: number, ty: number, tPos: Position): Edge {
  return { id, source: src, target: tgt, data: {
    startPos: { x: sx, y: sy, position: sPos },
    endPos: { x: tx, y: ty, position: tPos },
    sourceIsWaypoint: false, targetIsWaypoint: false,
  }} as any;
}

// ══════ Assertion helpers ══════

function assertAllValid(): AssertionFn {
  return (result) => {
    for (const [eid, r] of Object.entries(result.routes)) {
      const route = r as any;
      if (!route.validation.valid) return { pass: false, error: `Edge ${eid}: ${route.validation.errors.join(', ')}` };
    }
    return { pass: true, error: '' };
  };
}

function assertNoSharedSpine(): AssertionFn {
  return (result) => {
    const routes = Object.values(result.routes) as any[];
    for (let i = 0; i < routes.length; i++) for (let j = i + 1; j < routes.length; j++) {
      const a = routes[i].points, b = routes[j].points;
      for (let ai = 0; ai < a.length - 1; ai++) for (let bi = 0; bi < b.length - 1; bi++) {
        const aV = Math.abs(a[ai].x - a[ai+1].x) < 0.5;
        const bV = Math.abs(b[bi].x - b[bi+1].x) < 0.5;
        if (aV && bV && Math.abs(a[ai].x - b[bi].x) < 3) {
          const overlap = Math.min(Math.max(a[ai].y,a[ai+1].y),Math.max(b[bi].y,b[bi+1].y)) -
                          Math.max(Math.min(a[ai].y,a[ai+1].y),Math.min(b[bi].y,b[bi+1].y));
          if (overlap > 8) return { pass: false, error: `Shared vertical spine at x=${a[ai].x.toFixed(0)}, overlap ${overlap.toFixed(0)}px` };
        }
      }
    }
    return { pass: true, error: '' };
  };
}

function assertMinReadability(threshold: number): AssertionFn {
  return (result) => {
    const score = result.globalReadability?.overall ?? 0;
    if (score < threshold) return { pass: false, error: `Global readability ${score} < ${threshold}` };
    return { pass: true, error: '' };
  };
}

function assertHasJumps(): AssertionFn {
  return (result) => {
    const routes = Object.values(result.routes) as any[];
    const totalJumps = routes.reduce((sum: number, r: any) => sum + (r.jumps?.length || 0), 0);
    if (totalJumps === 0) return { pass: false, error: 'Expected at least one jump decoration' };
    return { pass: true, error: '' };
  };
}

function assertStubsUnique(): AssertionFn {
  return (result) => {
    const routes = Object.values(result.routes) as any[];
    const stubs = routes.filter(r => r.points.length >= 2).map(r => r.points[1]);
    for (let i = 0; i < stubs.length; i++) for (let j = i + 1; j < stubs.length; j++) {
      if (Math.abs(stubs[i].x - stubs[j].x) < 2 && Math.abs(stubs[i].y - stubs[j].y) < 2) {
        return { pass: false, error: `Stubs ${i},${j} overlap at (${stubs[i].x.toFixed(0)},${stubs[i].y.toFixed(0)})` };
      }
    }
    return { pass: true, error: '' };
  };
}

// ══════ Scene Definitions ══════

export const REGRESSION_SCENES: RegressionScene[] = [
  // Scene A: MCU → Servo adjacent PWM/VCC/GND
  {
    name: 'A: MCU→Servo adjacent pins (PWM/VCC/GND)',
    description: 'Three adjacent right-side MCU pins connect to three servo pins. Must have unique stubs, no shared spine.',
    nodes: [mkNode('mcu', 100, 100, 160, 200, 'generic', 'MCU'), mkNode('servo', 500, 120, 120, 80, 'servo', 'SG90')],
    edges: [
      mkEdge('e1', 'mcu', 'servo', 260, 132, Position.Right, 500, 148, Position.Left),
      mkEdge('e2', 'mcu', 'servo', 260, 148, Position.Right, 500, 164, Position.Left),
      mkEdge('e3', 'mcu', 'servo', 260, 164, Position.Right, 500, 180, Position.Left),
    ],
    assertions: [assertAllValid(), assertNoSharedSpine(), assertStubsUnique(), assertMinReadability(60)],
  },
  // Scene B: Sensor power pins
  {
    name: 'B: Sensor power (VIN/GND nearby)',
    description: 'Two adjacent left-side sensor pins (VIN, GND) connect to power sources. Must not look shorted.',
    nodes: [
      mkNode('pwr', 50, 100, 80, 100), mkNode('gnd', 50, 250, 80, 60),
      mkNode('sensor', 400, 100, 120, 160, 'generic', 'VL53L5CX'),
    ],
    edges: [
      mkEdge('e1', 'pwr', 'sensor', 130, 150, Position.Right, 400, 132, Position.Left),
      mkEdge('e2', 'gnd', 'sensor', 130, 280, Position.Right, 400, 148, Position.Left),
    ],
    assertions: [assertAllValid(), assertNoSharedSpine(), assertMinReadability(60)],
  },
  // Scene C: Motor driver parallel corridor
  {
    name: 'C: Motor driver parallel wires (4 adjacent pins)',
    description: 'Dense parallel wires from 4 adjacent pins. No shared spines allowed.',
    nodes: [mkNode('drv', 100, 100, 100, 120), mkNode('mtr', 400, 100, 100, 120)],
    edges: Array.from({ length: 4 }, (_, i) =>
      mkEdge(`e${i}`, 'drv', 'mtr', 200, 132 + i * 16, Position.Right, 400, 132 + i * 16, Position.Left)
    ),
    assertions: [assertAllValid(), assertNoSharedSpine(), assertStubsUnique(), assertMinReadability(50)],
  },
  // Scene D: MCU pin bank fanout to spread targets
  {
    name: 'D: MCU fanout (3 right-side pins)',
    description: '3 adjacent pins fan out to separate targets. Staggered stubs must be visible.',
    nodes: [
      mkNode('mcu', 100, 100, 160, 180),
      mkNode('t0', 500, 50, 80, 60),
      mkNode('t1', 500, 250, 80, 60),
      mkNode('t2', 500, 450, 80, 60),
    ],
    edges: [
      mkEdge('e0', 'mcu', 't0', 260, 132, Position.Right, 500, 80, Position.Left),
      mkEdge('e1', 'mcu', 't1', 260, 148, Position.Right, 500, 280, Position.Left),
      mkEdge('e2', 'mcu', 't2', 260, 164, Position.Right, 500, 480, Position.Left),
    ],
    assertions: [assertAllValid(), assertStubsUnique(), assertMinReadability(50)],
  },
  // Scene E: Crossing stress
  {
    name: 'E: Crossing with jump decoration',
    description: 'Two perpendicular wires must produce a clean jump at their intersection.',
    nodes: [
      mkNode('h1', 100, 200, 80, 60), mkNode('h2', 500, 200, 80, 60),
      mkNode('v1', 300, 50, 80, 60), mkNode('v2', 300, 400, 80, 60),
    ],
    edges: [
      mkEdge('eh', 'h1', 'h2', 180, 230, Position.Right, 500, 230, Position.Left),
      mkEdge('ev', 'v1', 'v2', 340, 110, Position.Bottom, 340, 400, Position.Top),
    ],
    assertions: [assertAllValid(), assertHasJumps(), assertMinReadability(60)],
  },
  // Scene F: Body clearance stress
  {
    name: 'F: Body clearance (blocker between src/dst)',
    description: 'Wire must route around a blocker component between source and destination.',
    nodes: [mkNode('L', 50, 150, 80, 60), mkNode('R', 450, 150, 80, 60), mkNode('B', 200, 80, 180, 140)],
    edges: [mkEdge('e1', 'L', 'R', 130, 180, Position.Right, 450, 180, Position.Left)],
    assertions: [assertAllValid(), assertMinReadability(50)],
  },
  // Scene G: Selective local beautify
  {
    name: 'G: Selective local beautify (preserved locked)',
    description: 'Verifies that locked routes are not mutated even when beautify is triggered locally.',
    nodes: [mkNode('a', 100, 100, 80, 60), mkNode('b', 400, 100, 80, 60)],
    edges: [{ 
      id: 'e_locked', source: 'a', target: 'b', 
      data: { startPos: { x: 180, y: 130, position: Position.Right }, endPos: { x: 400, y: 130, position: Position.Left }, locked: true } 
    } as any],
    assertions: [
      (result) => {
        const r = result.routes['e_locked'];
        if (!r.locked) return { pass: false, error: 'Edge should remain locked' };
        return { pass: true, error: '' };
      }
    ],
  },
  // Scene H: Route stability (manual points)
  {
    name: 'H: Route stability (manual overrides)',
    description: 'Verifies that manual points are preserved through the pipeline.',
    nodes: [mkNode('a', 100, 100, 80, 60), mkNode('b', 400, 100, 80, 60)],
    edges: [{ 
      id: 'e_manual', source: 'a', target: 'b', 
      data: { 
        startPos: { x: 180, y: 130, position: Position.Right }, 
        endPos: { x: 400, y: 130, position: Position.Left }, 
        locked: true,
        computedPoints: [{x: 180, y: 130}, {x: 200, y: 130}, {x: 200, y: 200}, {x: 400, y: 200}, {x: 400, y: 130}]
      } 
    } as any],
    assertions: [
      (result) => {
        const r = result.routes['e_manual'];
        if (r.points.length !== 5) return { pass: false, error: `Expected 5 manual points, got ${r.points.length}` };
        return { pass: true, error: '' };
      }
    ],
  },
];
