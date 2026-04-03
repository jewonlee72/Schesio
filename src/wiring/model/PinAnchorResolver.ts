/**
 * PinAnchorResolver.ts — Authoritative pin position and side resolution.
 * 
 * This is the ONLY source for pin coordinates and legal entry/exit sides.
 * No other module may compute pin positions independently.
 */
import type { Node } from '@xyflow/react';
import { Position } from '@xyflow/react';
import type { PinAnchor, PinSide, ComponentGeometry, Point, Rect } from './WiringTypes';

const PIN_SPACING = 16;
const PADDING_V = 32;
const PADDING_H = 24;

function positionToSide(p: Position): PinSide {
  switch (p) {
    case Position.Left: return 'left';
    case Position.Right: return 'right';
    case Position.Top: return 'top';
    case Position.Bottom: return 'bottom';
    default: return 'right';
  }
}

/**
 * Rotate a point around a center by degrees.
 */
function rotatePoint(p: Point, center: Point, angleDeg: number): Point {
  if (angleDeg === 0) return p;
  const rad = (angleDeg * Math.PI) / 180;
  const s = Math.sin(rad);
  const c = Math.cos(rad);

  // Translate point to origin
  const x = p.x - center.x;
  const y = p.y - center.y;

  // Rotate point
  const nx = x * c - y * s;
  const ny = x * s + y * c;

  // Translate point back
  return { x: nx + center.x, y: ny + center.y };
}

/**
 * Rotate a pin side based on node rotation.
 */
function rotateSide(side: PinSide, angleDeg: number): PinSide {
  const sides: PinSide[] = ['top', 'right', 'bottom', 'left'];
  const idx = sides.indexOf(side);
  if (idx === -1) return side;

  // Normalize angle to steps of 90 degrees
  const steps = Math.round((angleDeg % 360) / 90);
  const newIdx = (idx + steps + 4) % 4;
  return sides[newIdx];
}

/**
 * Get axis-aligned bounding box for a rotated rectangle.
 */
function getRotatedBoundingBox(r: Rect, angleDeg: number): Rect {
  if (angleDeg === 0) return r;
  
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const center = { x: cx, y: cy };

  const corners: Point[] = [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x, y: r.y + r.h },
    { x: r.x + r.w, y: r.y + r.h },
  ].map(p => rotatePoint(p, center, angleDeg));

  const minX = Math.min(...corners.map(p => p.x));
  const maxX = Math.max(...corners.map(p => p.x));
  const minY = Math.min(...corners.map(p => p.y));
  const maxY = Math.max(...corners.map(p => p.y));

  return {
    x: minX,
    y: minY,
    w: maxX - minX,
    h: maxY - minY,
  };
}

/**
 * Get default dimensions for a node type.
 */
function getDefaultDimensions(type: string | undefined): { w: number, h: number } {
  switch (type) {
    case 'esp32': return { w: 140, h: 354 };
    case 'esp32s3': return { w: 156, h: 402 };
    case 'esp32s3cam': return { w: 140, h: 280 };
    case 'vl53l5cx': return { w: 120, h: 160 };
    case 'mpu9250': return { w: 120, h: 210 };
    case 'resistor': case 'inductor': case 'switch': return { w: 60, h: 20 };
    case 'capacitor': case 'led': return { w: 40, h: 40 };
    case 'gnd': case 'vcc': return { w: 20, h: 30 };
    case 'switch_led': return { w: 60, h: 40 };
    case 'rgb_led': return { w: 60, h: 60 };
    default: return { w: 100, h: 80 };
  }
}

/**
 * Resolve all pin anchors for a single component node.
 */
export function resolveComponentPins(node: Node): PinAnchor[] {
  const config = (node.data?.customConfig as any) || {};
  const rotation = (node.data?.rotation as number) || 0;
  
  const pinsLeft: string[] = [...(config.pinsLeft || [])];
  const pinsRight: string[] = [...(config.pinsRight || [])];
  const pinsTop: string[] = [...(config.pinsTop || [])];
  const pinsBottom: string[] = [...(config.pinsBottom || [])];

  // Special handling for hardcoded nodes
  if (node.type === 'esp32') {
    pinsLeft.push(...['3V3','EN','VP','VN','34','35','32','33','25','26','27','14','12','13','GND','VIN','NC','NC','NC']);
    pinsRight.push(...['GND','D23','D22','TX0','RX0','D21','D19','D18','D5','TX2','RX2','D4','D2','D15','GND','3V3','NC','NC','NC']);
  } else if (node.type === 'esp32s3') {
    pinsLeft.push(...['3V3','3V3','RST','4','5','6','7','15','16','17','18','8','3','46','9','10','11','12','13','14','5V0','GND']);
    pinsRight.push(...['GND','TX','RX','1','2','42','41','40','39','38','37','36','35','0','45','48','47','21','20','19','GND','GND']);
  } else if (node.type === 'esp32s3cam') {
    // MATCH THE PIN IDS FROM GenericNode / Custom Nodes
    pinsLeft.push(...['5V', 'GND', '3V3', 'IO4', 'IO5', 'IO6', 'IO7', 'IO15', 'IO16']);
    pinsRight.push(...['GND', 'IO21', 'IO20', 'IO19', 'IO18', 'IO17', 'IO3', 'IO46', 'IO9']);
  } else if (node.type === 'servo') {
    pinsLeft.push('PWM');
    pinsRight.push(...['VCC', 'GND']);
  }


  // Determine dimensions
  const dims = getDefaultDimensions(node.type);
  const w = node.measured?.width || dims.w;
  const h = node.measured?.height || dims.h;
  const nx = node.position.x;
  const ny = node.position.y;
  
  const cx = nx + w / 2;
  const cy = ny + h / 2;
  const center = { x: cx, y: cy };

  // Adjust padding for symbols to center pins
  const isSymbol = ['resistor', 'capacitor', 'inductor', 'led', 'switch', 'gnd', 'vcc', 'switch_led', 'rgb_led'].includes(node.type as string);
  const pv = isSymbol ? (h / 2 - (Math.max(pinsLeft.length, pinsRight.length) - 1) * PIN_SPACING / 2) : PADDING_V;
  const ph = isSymbol ? (w / 2 - (Math.max(pinsTop.length, pinsBottom.length) - 1) * PIN_SPACING / 2) : PADDING_H;

  const anchors: PinAnchor[] = [];

  // Left-side pins
  pinsLeft.forEach((name, i) => {
    const rawPos = { x: nx, y: ny + pv + i * PIN_SPACING };
    anchors.push({
      pinId: `p-left-${name.toLowerCase().replace(/\+/g, 'plus').replace(/-/g, 'minus').replace(/\W/g, '_')}-${i}`,
      nodeId: node.id,
      pos: rotatePoint(rawPos, center, rotation),
      side: rotateSide('left', rotation),
      sideIndex: i,
      sidePinCount: pinsLeft.length,
    });
  });

  // Right-side pins
  pinsRight.forEach((name, i) => {
    const rawPos = { x: nx + w, y: ny + pv + i * PIN_SPACING };
    anchors.push({
      pinId: `p-right-${name.toLowerCase().replace(/\+/g, 'plus').replace(/-/g, 'minus').replace(/\W/g, '_')}-${i}`,
      nodeId: node.id,
      pos: rotatePoint(rawPos, center, rotation),
      side: rotateSide('right', rotation),
      sideIndex: i,
      sidePinCount: pinsRight.length,
    });
  });

  // Top-side pins
  pinsTop.forEach((name, i) => {
    const rawPos = { x: nx + ph + i * PIN_SPACING, y: ny };
    anchors.push({
      pinId: `p-top-${name.toLowerCase().replace(/\+/g, 'plus').replace(/-/g, 'minus').replace(/\W/g, '_')}-${i}`,
      nodeId: node.id,
      pos: rotatePoint(rawPos, center, rotation),
      side: rotateSide('top', rotation),
      sideIndex: i,
      sidePinCount: pinsTop.length,
    });
  });

  // Bottom-side pins
  pinsBottom.forEach((name, i) => {
    const rawPos = { x: nx + ph + i * PIN_SPACING, y: ny + h };
    anchors.push({
      pinId: `p-bottom-${name.toLowerCase().replace(/\+/g, 'plus').replace(/-/g, 'minus').replace(/\W/g, '_')}-${i}`,
      nodeId: node.id,
      pos: rotatePoint(rawPos, center, rotation),
      side: rotateSide('bottom', rotation),
      sideIndex: i,
      sidePinCount: pinsBottom.length,
    });
  });

  return anchors;
}

/**
 * Resolve a pin anchor from React Flow edge connection data.
 * Used when we have sourceX/sourceY/sourcePosition from React Flow.
 */
export function resolveFromEdgeData(
  pos: { x: number; y: number; position: Position },
  nodeId: string,
  allAnchors: PinAnchor[]
): PinAnchor {
  // Try to find exact match from pre-resolved anchors
  const match = allAnchors.find(
    a => a.nodeId === nodeId && Math.abs(a.pos.x - pos.x) < 5 && Math.abs(a.pos.y - pos.y) < 5
  );
  if (match) return match;

  // Fallback: create ad-hoc anchor (for waypoints or unknown nodes)
  return {
    pinId: `adhoc-${nodeId}-${pos.x.toFixed(0)}-${pos.y.toFixed(0)}`,
    nodeId,
    pos: { x: pos.x, y: pos.y },
    side: positionToSide(pos.position),
    sideIndex: 0,
    sidePinCount: 1,
  };
}

/**
 * Build ComponentGeometry for all non-waypoint nodes.
 */
export function resolveAllComponents(nodes: Node[]): ComponentGeometry[] {
  return nodes
    .filter(n => n.type !== 'waypoint')
    .map(n => {
      const rotation = (n.data?.rotation as number) || 0;
      const dims = getDefaultDimensions(n.type);
      const w = n.measured?.width || dims.w;
      const h = n.measured?.height || dims.h;
      
      const bodyRect = getRotatedBoundingBox({
        x: n.position.x,
        y: n.position.y,
        w,
        h,
      }, rotation);

      return {
        nodeId: n.id,
        bodyRect,
        pins: resolveComponentPins(n),
      };
    });
}
