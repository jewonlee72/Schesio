/**
 * PinStubBuilder.ts — Generate staggered per-pin exit stubs.
 * 
 * HARD RULES:
 * - Each adjacent pin must have its own visible initial route
 * - Stubs must not visually collapse into one collector
 * - Stubs extend automatically when blocked by obstacles
 */
import type { PinAnchor, PinStub, PinSide, Point, Obstacle } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';
import { pointInsideRect } from './ObstacleMap';

/**
 * Compute staggered stub length for a pin based on its side index.
 * Pin 0 gets BASE_STUB, Pin 1 gets BASE_STUB + LANE_SPACE, etc.
 */
function computeStubLength(sideIndex: number): number {
  return C.BASE_STUB + sideIndex * C.LANE_SPACE;
}

/**
 * Compute stub endpoint given pin position and side.
 */
function computeStubEnd(pin: Point, side: PinSide, stubLen: number): Point {
  switch (side) {
    case 'left':   return { x: pin.x - stubLen, y: pin.y };
    case 'right':  return { x: pin.x + stubLen, y: pin.y };
    case 'top':    return { x: pin.x, y: pin.y - stubLen };
    case 'bottom': return { x: pin.x, y: pin.y + stubLen };
  }
}

/**
 * Build a pin stub, extending it if the endpoint lands inside an obstacle.
 */
export function buildPinStub(
  pin: PinAnchor,
  obstacles: Obstacle[],
  excludeNodeId?: string
): PinStub {
  let stubLen = computeStubLength(pin.sideIndex);
  let end = computeStubEnd(pin.pos, pin.side, stubLen);
  
  // Extend stub until endpoint clears all non-own obstacles
  const relevantObs = obstacles.filter(o => o.nodeId !== (excludeNodeId || pin.nodeId));
  let extensions = 0;
  while (relevantObs.some(o => pointInsideRect(end, o.hardRect)) && extensions < 10) {
    extensions++;
    stubLen += C.GRID;
    end = computeStubEnd(pin.pos, pin.side, stubLen);
  }
  
  return {
    pin,
    start: { ...pin.pos },
    end,
    length: stubLen,
  };
}

/**
 * Build stubs for a batch of pins, ensuring staggered lengths per component side.
 */
export function buildStubsForEdges(
  pins: Array<{ edgeId: string; isSource: boolean; pin: PinAnchor }>,
  obstacles: Obstacle[]
): Map<string, PinStub> {
  const result = new Map<string, PinStub>();
  
  // Group by node + side for staggering
  const groups = new Map<string, typeof pins>();
  for (const entry of pins) {
    const key = `${entry.pin.nodeId}:${entry.pin.side}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(entry);
  }
  
  // Sort each group by pin position and assign staggered indices
  for (const [, group] of groups) {
    const side = group[0].pin.side;
    if (side === 'left' || side === 'right') {
      group.sort((a, b) => a.pin.pos.y - b.pin.pos.y);
    } else {
      group.sort((a, b) => a.pin.pos.x - b.pin.pos.x);
    }
    
    group.forEach((entry, i) => {
      // Override sideIndex for this routing batch
      const adjustedPin = { ...entry.pin, sideIndex: i, sidePinCount: group.length };
      const stub = buildPinStub(adjustedPin, obstacles);
      const key = `${entry.edgeId}:${entry.isSource ? 'src' : 'tgt'}`;
      result.set(key, stub);
    });
  }
  
  return result;
}
