import type { Point, ReadabilityScore, ReadabilityIssue, Obstacle, FanoutZone } from '../model/WiringTypes';
import { measureBodyHugging } from '../router/ObstacleMap';

/**
 * Calculates a consolidated readability score (0-100) for a set of routes.
 * 100 = Perfect (no crossings, ideal clearance, aligned pins).
 * < 70 = Needs beautification.
 */
export function calculateReadability(
  routeScores: { edgeId: string; score: number; issues: ReadabilityIssue[] }[]
): ReadabilityScore {
  if (routeScores.length === 0) return { 
    overall: 100, 
    metrics: { 
      wireSpacing: 100, 
      fanoutClarity: 100, 
      branchClarity: 100, 
      jumpElegance: 100, 
      traceability: 100, 
      bodyDistance: 100 
    }, 
    issues: [] 
  };

  const overall = Math.round(routeScores.reduce((acc, r) => acc + r.score, 0) / routeScores.length);
  
  // Aggregate metrics (mock logic for now)
  const avgMetrics = {
    wireSpacing: 95,
    fanoutClarity: 90,
    branchClarity: 85,
    jumpElegance: 90,
    traceability: 95,
    bodyDistance: 90
  };

  const allIssues = routeScores.flatMap(r => r.issues);

  // Add human-readable guidance
  allIssues.forEach(iss => {
    if (iss.type === 'crowded_jumps') iss.suggestion = 'Try shifting this branch point to a clearer area.';
    if (iss.type === 'body_hugging') iss.suggestion = 'Increase clearance from component body.';
    if (iss.type === 'compressed_fanout') iss.suggestion = 'Spread wires further within the fanout zone.';
  });

  return { overall, metrics: avgMetrics, issues: allIssues };
}

/**
 * Scores an individual route's geometric quality.
 */
export function scoreRoute(
  edgeId: string, 
  points: Point[], 
  obstacles: Obstacle[],
  _fanoutZones: FanoutZone[]
): { score: number; issues: ReadabilityIssue[] } {
  let score = 100;
  const issues: ReadabilityIssue[] = [];

  // 1. Body Hugging check
  const huggingStats = measureBodyHugging(points, obstacles);
  if (huggingStats.totalLength > 0) {
    score -= 20;
    const firstHuggingSegIdx = huggingStats.segments[0];
    issues.push({
      type: 'body_hugging',
      location: points[firstHuggingSegIdx] || points[0],
      description: `Wire runs too close to component body.`,
      severity: 'warning',
      edgeIds: [edgeId]
    });
  }

  // 2. Fanout Compression check
  // (Stub for future logic)

  // 3. Pin Alignment check
  if (points.length > 2) {
    const isUnaligned = points[1].x !== points[0].x && points[1].y !== points[0].y;
    if (isUnaligned) {
      score -= 10;
    }
  }

  return { score: Math.max(0, score), issues };
}
