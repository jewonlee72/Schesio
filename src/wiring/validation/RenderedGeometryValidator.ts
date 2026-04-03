/**
 * RenderedGeometryValidator.ts — Validate FINAL rendered geometry.
 * 
 * Screen truth beats model truth.
 * Validates after all beautification and decoration planning.
 */
import type { PinAnchor, Point, Obstacle, FanoutZone, ValidationResult } from '../model/WiringTypes';
import { segmentIntersectsRect } from '../router/ObstacleMap';
import { isInsideFanoutZone } from '../model/FanoutZoneBuilder';

/**
 * Validate a beautified route's final rendered geometry.
 */
export function validateRenderedGeometry(
  points: Point[],
  sourcePin: PinAnchor,
  targetPin: PinAnchor,
  obstacles: Obstacle[],
  fanoutZones: FanoutZone[]
): ValidationResult {
  const errors: string[] = [];
  const EPS = 1.5;
  
  const checks = {
    endpointsOnPins: true,
    allOrthogonal: true,
    noBodyPenetration: true,
    noBranchInFanout: true,
    jumpsAreOverlayOnly: true,
    legalPinEntry: true,
  };
  
  if (points.length < 2) {
    errors.push('Path has fewer than 2 points');
    return { valid: false, errors, checks };
  }

  // Check 1: Endpoints land on exact pin centers
  const first = points[0], last = points[points.length - 1];
  if (Math.abs(first.x - sourcePin.pos.x) > EPS || Math.abs(first.y - sourcePin.pos.y) > EPS) {
    errors.push(`Start (${first.x.toFixed(1)},${first.y.toFixed(1)}) not on source pin (${sourcePin.pos.x.toFixed(1)},${sourcePin.pos.y.toFixed(1)})`);
    checks.endpointsOnPins = false;
  }
  if (Math.abs(last.x - targetPin.pos.x) > EPS || Math.abs(last.y - targetPin.pos.y) > EPS) {
    errors.push(`End not on target pin`);
    checks.endpointsOnPins = false;
  }
  
  // Check 2: All segments orthogonal
  for (let i = 0; i < points.length - 1; i++) {
    const dx = Math.abs(points[i].x - points[i + 1].x);
    const dy = Math.abs(points[i].y - points[i + 1].y);
    if (dx > 0.5 && dy > 0.5) {
      errors.push(`Seg ${i} is diagonal`);
      checks.allOrthogonal = false;
    }
  }

  // Check 3: No body penetration
  // We allow the VERY FIRST and VERY LAST segments to overlap with their own node (to exit/enter pins)
  // but all intermediate segments MUST NOT penetrate any node body (including their own).
  for (let i = 0; i < points.length - 1; i++) {
    const isFirstSeg = i === 0;
    const isLastSeg = i === points.length - 2;

    for (const obs of obstacles) {
      // If it's the source node, allow the first segment to intersect (pin exit)
      if (isFirstSeg && obs.nodeId === sourcePin.nodeId) continue;
      // If it's the target node, allow the last segment to intersect (pin entry)
      if (isLastSeg && obs.nodeId === targetPin.nodeId) continue;

      if (segmentIntersectsRect(points[i], points[i + 1], obs.hardRect)) {
        errors.push(`Seg ${i} penetrates ${obs.nodeId} body`);
        checks.noBodyPenetration = false;
        break;
      }
    }
  }

  // Check 4: No branchpoints inside fanout zones
  // (vertex = potential branchpoint)
  for (let i = 1; i < points.length - 1; i++) {
    const zone = isInsideFanoutZone(points[i], fanoutZones);
    if (zone && zone.nodeId !== sourcePin.nodeId && zone.nodeId !== targetPin.nodeId) {
      errors.push(`Vertex ${i} is inside ${zone.nodeId} fanout zone`);
      checks.noBranchInFanout = false;
    }
  }

  // Check 5: Legal pin entry direction
  if (points.length >= 2) {
    const entryOk = checkPinEntry(points[0], points[1], sourcePin);
    if (!entryOk) {
      errors.push('Source pin exit direction is wrong');
      checks.legalPinEntry = false;
    }
    const exitOk = checkPinEntry(points[points.length - 1], points[points.length - 2], targetPin);
    if (!exitOk) {
      errors.push('Target pin entry direction is wrong');
      checks.legalPinEntry = false;
    }
  }

  return { valid: errors.length === 0, errors, checks };
}

function checkPinEntry(pinPt: Point, nextPt: Point, pin: PinAnchor): boolean {
  const dx = nextPt.x - pinPt.x;
  const dy = nextPt.y - pinPt.y;
  
  switch (pin.side) {
    case 'left':   return dx < -0.5 && Math.abs(dy) < 0.5;
    case 'right':  return dx > 0.5 && Math.abs(dy) < 0.5;
    case 'top':    return dy < -0.5 && Math.abs(dx) < 0.5;
    case 'bottom': return dy > 0.5 && Math.abs(dx) < 0.5;
    default: return true;
  }
}
