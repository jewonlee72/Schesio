/**
 * FanoutZoneBuilder.ts — Defines protected zones outside component pin banks.
 * 
 * HARD RULES:
 * - No branchpoint inside fanout zone
 * - No crossing inside fanout zone
 * - No shared collector inside fanout zone
 * - No merge inside fanout zone
 * - Only: pin anchors, fixed outward stubs, dedicated per-pin approach segments
 */
import type { ComponentGeometry, FanoutZone, PinAnchor, PinSide, Rect, Point } from './WiringTypes';
import { WIRING_CONSTANTS as C } from './WiringTypes';

/**
 * Build fanout zones for all sides of a component that have pins.
 */
export function buildFanoutZones(comp: ComponentGeometry): FanoutZone[] {
  const zones: FanoutZone[] = [];
  const bySide = groupPinsBySide(comp.pins);

  for (const [side, pins] of bySide) {
    if (pins.length === 0) continue;
    const depth = computeFanoutDepth(pins.length);
    const rect = computeFanoutRect(comp.bodyRect, side, depth);
    zones.push({ nodeId: comp.nodeId, side, rect, pins, depth });
  }

  return zones;
}

/**
 * Build fanout zones for all components.
 */
export function buildAllFanoutZones(components: ComponentGeometry[]): FanoutZone[] {
  return components.flatMap(buildFanoutZones);
}

/**
 * Check if a point is inside any fanout zone.
 */
export function isInsideFanoutZone(pt: Point, zones: FanoutZone[]): FanoutZone | null {
  for (const z of zones) {
    if (pt.x >= z.rect.x && pt.x <= z.rect.x + z.rect.w &&
        pt.y >= z.rect.y && pt.y <= z.rect.y + z.rect.h) {
      return z;
    }
  }
  return null;
}

/**
 * Compute fanout depth based on pin density.
 * More pins = larger fanout zone to prevent early convergence.
 */
function computeFanoutDepth(pinCount: number): number {
  return Math.min(
    C.FANOUT_MAX_DEPTH,
    C.FANOUT_BASE_DEPTH + pinCount * C.FANOUT_PER_PIN_DEPTH
  );
}

/**
 * Compute the fanout rectangle for a given component side.
 */
function computeFanoutRect(body: Rect, side: PinSide, depth: number): Rect {
  switch (side) {
    case 'left':
      return { x: body.x - depth, y: body.y, w: depth, h: body.h };
    case 'right':
      return { x: body.x + body.w, y: body.y, w: depth, h: body.h };
    case 'top':
      return { x: body.x, y: body.y - depth, w: body.w, h: depth };
    case 'bottom':
      return { x: body.x, y: body.y + body.h, w: body.w, h: depth };
  }
}

function groupPinsBySide(pins: PinAnchor[]): Map<PinSide, PinAnchor[]> {
  const map = new Map<PinSide, PinAnchor[]>();
  for (const p of pins) {
    if (!map.has(p.side)) map.set(p.side, []);
    map.get(p.side)!.push(p);
  }
  // Sort pins by position within each side
  for (const [side, sidePins] of map) {
    if (side === 'left' || side === 'right') {
      sidePins.sort((a, b) => a.pos.y - b.pos.y);
    } else {
      sidePins.sort((a, b) => a.pos.x - b.pos.x);
    }
    sidePins.forEach((p, i) => { p.sideIndex = i; });
  }
  return map;
}
