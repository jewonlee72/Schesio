import type { Node, Edge } from '@xyflow/react';
import { Position } from '@xyflow/react';
import type {
  BeautifiedRoute, NetEdge,
  PinAnchor, RouteSkeleton,
  WiringPipelineResult,
  BeautifyOptions,
} from './model/WiringTypes';
import { resolveAllComponents, resolveFromEdgeData } from './model/PinAnchorResolver';
import { buildAllFanoutZones } from './model/FanoutZoneBuilder';
import { buildObstacles } from './router/ObstacleMap';
import { buildStubsForEdges } from './router/PinStubBuilder';
import { routeBetweenStubs } from './router/SkeletonRouter';
import { beautifyRoutes } from './beautify/AutoBeautifyEngine';
import { calculateReadability } from './validation/ReadabilityScorer';
import { lockManager } from './workflow/RouteLockManager';

function posToSide(pos: Position): 'left' | 'right' | 'top' | 'bottom' {
  switch (pos) {
    case Position.Left: return 'left';
    case Position.Right: return 'right';
    case Position.Top: return 'top';
    case Position.Bottom: return 'bottom';
    default: return 'right';
  }
}

export function runWiringPipeline(
  nodes: Node[],
  edges: Edge[],
  _isDragging: boolean,
  options?: BeautifyOptions
): WiringPipelineResult {
  const startTime = performance.now();
  const emptyResult: WiringPipelineResult = {
    routes: {},
    globalReadability: {
      overall: 100,
      metrics: { 
        wireSpacing: 100, fanoutClarity: 100, branchClarity: 100, 
        jumpElegance: 100, traceability: 100, bodyDistance: 100 
      },
      issues: [],
    },
    processingTimeMs: 0,
  };

  if (edges.length === 0) return emptyResult;

  try {
    const components = resolveAllComponents(nodes);
    const allPins = components.flatMap(c => c.pins);
    const fanoutZones = buildAllFanoutZones(components);
    const obstacles = buildObstacles(components);
    
    const edgePins: Array<{ edgeId: string; isSource: boolean; pin: PinAnchor }> = [];
    const netEdges: NetEdge[] = [];
    
    for (const edge of edges) {
      if (!edge.data?.startPos || !edge.data?.endPos) continue;
      const sp = edge.data.startPos as { x: number; y: number; position: Position };
      const tp = edge.data.endPos as { x: number; y: number; position: Position };
      const srcWpt = edge.data.sourceIsWaypoint === true;
      const tgtWpt = edge.data.targetIsWaypoint === true;

      const srcNodeId = edge.source || 'unknown';
      const tgtNodeId = edge.target || 'unknown';

      const srcPin = srcWpt ? createWaypointPin(sp, srcNodeId) : resolveFromEdgeData(sp, srcNodeId, allPins);
      const tgtPin = tgtWpt ? createWaypointPin(tp, tgtNodeId) : resolveFromEdgeData(tp, tgtNodeId, allPins);

      edgePins.push({ edgeId: edge.id, isSource: true, pin: srcPin });
      edgePins.push({ edgeId: edge.id, isSource: false, pin: tgtPin });
      
      netEdges.push({
        edgeId: edge.id,
        netId: edge.data?.rootEdgeId as string || edge.id,
        sourcePin: srcPin,
        targetPin: tgtPin,
      });
    }
    
    const stubs = buildStubsForEdges(edgePins, obstacles);
    const skeletons: RouteSkeleton[] = [];
    for (const ne of netEdges) {
      const srcStub = stubs.get(`${ne.edgeId}:src`);
      const tgtStub = stubs.get(`${ne.edgeId}:tgt`);
      if (!srcStub || !tgtStub) continue;
      const skeleton = routeBetweenStubs(srcStub, tgtStub, obstacles, ne.edgeId, ne.netId);
      skeletons.push(skeleton);
    }
    
    const beautifyOpts: BeautifyOptions = options || {
      edgeIds: null,
      region: null,
      jumpPreferences: (lockManager as any).state.jumpPreferences,
      respectLocks: true,
      lockedEdges: (lockManager as any).state.lockedEdges,
      manualPoints: (lockManager as any).state.manualPoints,
      targetScore: 85,
      maxIterations: 3
    };

    const beautified = beautifyRoutes(skeletons, obstacles, fanoutZones, components, beautifyOpts);
    
    const globalReadability = calculateReadability(beautified.map(r => ({
      edgeId: r.edgeId,
      score: r.readability.overall,
      issues: r.readability.issues
    })));
    
    const routes: Record<string, BeautifiedRoute> = {};
    for (const r of beautified) routes[r.edgeId] = r;
    
    return {
      routes,
      globalReadability,
      processingTimeMs: performance.now() - startTime,
    };
  } catch (err) {
    console.error('[WiringPipeline] Fatal:', err);
    return { ...emptyResult, processingTimeMs: performance.now() - startTime };
  }
}

function createWaypointPin(pos: { x: number; y: number; position: Position }, nodeId: string): PinAnchor {
  return {
    pinId: `wp-${nodeId}`,
    nodeId,
    pos: { x: pos.x, y: pos.y },
    side: posToSide(pos.position),
    sideIndex: 0,
    sidePinCount: 1,
  };
}
