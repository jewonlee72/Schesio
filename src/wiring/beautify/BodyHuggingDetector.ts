/**
 * BodyHuggingDetector.ts — Detect and fix routes that run too close to component bodies.
 * 
 * A "body-hugging" segment is one that:
 * - Runs within the soft clearance zone (40px) but outside the hard keepout (20px)
 * - Is longer than BODY_HUG_MIN_LENGTH (40px)
 * - Belongs to a non-source/non-target component
 * 
 * This makes wires harder to visually trace and trace ownership.
 * The pass detects hugging segments and proposes outward nudges.
 */
import type { Point, ReadabilityIssue, Obstacle } from '../model/WiringTypes';
import { WIRING_CONSTANTS as C } from '../model/WiringTypes';
import { segmentIntersectsRect } from '../router/ObstacleMap';

interface HugFix {
  edgeId: string;
  segIndex: number;
  nudgeDirection: 'x' | 'y';
  nudgeAmount: number;
}

/**
 * Detect body-hugging segments in routes and propose fixes.
 */
export function detectBodyHugging(
  edgeId: string,
  points: Point[],
  obstacles: Obstacle[],
  sourceNodeId: string,
  targetNodeId: string
): { issues: ReadabilityIssue[]; fixes: HugFix[] } {
  const issues: ReadabilityIssue[] = [];
  const fixes: HugFix[] = [];
  
  const relevantObs = obstacles.filter(
    o => o.nodeId !== sourceNodeId && o.nodeId !== targetNodeId
  );
  
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i], p2 = points[i + 1];
    const isHoriz = Math.abs(p1.y - p2.y) < 0.5;
    const segLen = Math.abs(p1.x - p2.x) + Math.abs(p1.y - p2.y);
    
    if (segLen < C.BODY_HUG_MIN_LENGTH) continue;
    
    for (const obs of relevantObs) {
      // Inside soft but not hard = hugging
      const inSoft = segmentIntersectsRect(p1, p2, obs.softRect);
      const inHard = segmentIntersectsRect(p1, p2, obs.hardRect);
      
      if (inSoft && !inHard) {
        // Determine which side of the body the segment is on
        const seg_mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
        const body_cx = obs.hardRect.x + obs.hardRect.w / 2;
        const body_cy = obs.hardRect.y + obs.hardRect.h / 2;
        
        const nudgeDir: 'x' | 'y' = isHoriz ? 'y' : 'x';
        let nudgeAmt: number;
        
        if (nudgeDir === 'y') {
          // Horizontal segment hugging body — nudge up or down
          nudgeAmt = seg_mid.y < body_cy ? -C.LANE_SPACE : C.LANE_SPACE;
        } else {
          // Vertical segment hugging body — nudge left or right
          nudgeAmt = seg_mid.x < body_cx ? -C.LANE_SPACE : C.LANE_SPACE;
        }
        
        issues.push({
          type: 'body_hugging',
          severity: segLen > 80 ? 'error' : 'warning',
          description: `Seg ${i} of ${edgeId} hugs ${obs.nodeId} body for ${segLen.toFixed(0)}px`,
          edgeIds: [edgeId],
          location: seg_mid,
        });
        
        fixes.push({
          edgeId,
          segIndex: i,
          nudgeDirection: nudgeDir,
          nudgeAmount: nudgeAmt,
        });
        
        break; // One obs per segment
      }
    }
  }
  
  return { issues, fixes };
}

/**
 * Apply body-hugging fixes to route points.
 */
export function applyBodyHugFixes(
  points: Point[],
  fixes: HugFix[],
  edgeId: string
): Point[] {
  const edgeFixes = fixes.filter(f => f.edgeId === edgeId);
  if (edgeFixes.length === 0) return points;
  
  const result = points.map(p => ({ ...p }));
  
  for (const fix of edgeFixes) {
    const i = fix.segIndex;
    if (i < 0 || i >= result.length - 1) continue;
    
    if (fix.nudgeDirection === 'y') {
      result[i].y += fix.nudgeAmount;
      result[i + 1].y += fix.nudgeAmount;
    } else {
      result[i].x += fix.nudgeAmount;
      result[i + 1].x += fix.nudgeAmount;
    }
  }
  
  return result;
}
