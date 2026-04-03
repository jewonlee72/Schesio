import React, { createContext, useContext, useRef, useCallback, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { WiringPipelineResult, ReadabilityScore, BeautifyOptions, Obstacle, FanoutZone, Point } from '../wiring/model/WiringTypes';
import { runWiringPipeline } from '../wiring/WiringPipeline';
import { beautifyController } from '../wiring/workflow/BeautifyController';
import { lockManager } from '../wiring/workflow/RouteLockManager';
import { buildAllFanoutZones } from '../wiring/model/FanoutZoneBuilder';
import { resolveAllComponents } from '../wiring/model/PinAnchorResolver';
import { buildObstacles } from '../wiring/router/ObstacleMap';

interface RouteRequest {
    id: string;
    sourceX: number;
    sourceY: number;
    targetX: number;
    targetY: number;
    sourcePos: any;
    targetPos: any;
    sourceNodeId: string;
    targetNodeId: string;
}

interface RoutingContextType {
    requestRoute: (req: RouteRequest) => void;
    removeRoute: (id: string) => void;
    debugOverlay: boolean;
    setDebugOverlay: (v: boolean) => void;
    lastReadability: ReadabilityScore | null;
    triggerBeautify: (options?: BeautifyOptions) => void;
    lastResult: WiringPipelineResult | null;
    lockEdge: (id: string) => void;
    unlockEdge: (id: string) => void;
    resetWiring: () => void;
    isEdgeLocked: (id: string) => boolean;
    lockBranch: (netId: string, pos: Point) => void;
    setManualPoints: (edgeId: string, points: Point[]) => void;
    toggleJumpPreference: (id1: string, id2: string) => void;
    expandFanout: (edgeId: string) => void;
    compactFanout: (edgeId: string) => void;
    reorderLanes: (edgeId: string) => void;
    applyPreview: () => void;
    revertPreview: () => void;
    isPreviewing: boolean;
    fanoutZones: FanoutZone[];
    obstacles: Obstacle[];
}

const RoutingContext = createContext<RoutingContextType | null>(null);

export const useRouting = () => {
    const ctx = useContext(RoutingContext);
    if (!ctx) throw new Error("useRouting must be used within RoutingProvider");
    return ctx;
};

export function RoutingProvider({ children }: { children: React.ReactNode }) {
    const { getNodes, setEdges } = useReactFlow();
    const [debugOverlay, setDebugOverlay] = useState(false);
    const [lastReadability, setLastReadability] = useState<ReadabilityScore | null>(null);
    const [lastResult, setLastResult] = useState<WiringPipelineResult | null>(null);
    const [fanoutZones, setFanoutZones] = useState<FanoutZone[]>([]);
    const [obstacles, setObstacles] = useState<Obstacle[]>([]);

    const requestsRef = useRef<Record<string, RouteRequest>>({});
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const versionRef = useRef(0);

    const executeRouting = useCallback((options?: BeautifyOptions) => {
        const ver = ++versionRef.current;
        const nodes = getNodes();
        // Allow routing during drag to improve responsiveness
        // if (nodes.some(n => n.dragging)) { timeoutRef.current = setTimeout(() => executeRouting(options), 80); return; }

        const requests = Object.values(requestsRef.current);
        const edgesForEngine = requests.map(r => {
            const srcNode = nodes.find(n => n.id === r.sourceNodeId);
            const tgtNode = nodes.find(n => n.id === r.targetNodeId);
            return {
                id: r.id, source: r.sourceNodeId, target: r.targetNodeId,
                data: {
                    startPos: { x: r.sourceX, y: r.sourceY, position: r.sourcePos },
                    endPos:   { x: r.targetX, y: r.targetY, position: r.targetPos },
                    sourceIsWaypoint: srcNode?.type === 'waypoint',
                    targetIsWaypoint: tgtNode?.type === 'waypoint',
                }
            };
        });

        // Resolve geometry for overlay
        const components = resolveAllComponents(nodes);
        setFanoutZones(buildAllFanoutZones(components));
        setObstacles(buildObstacles(components));

        let result: WiringPipelineResult;
        try { result = runWiringPipeline(nodes, edgesForEngine as any, false, options); }
        catch (err) { console.error('[RoutingContext] Pipeline error:', err); return; }
        if (ver !== versionRef.current) return;

        setLastResult(result);
        setLastReadability(result.globalReadability);

        setEdges(edges => edges.map(e => {
            const r = result.routes[e.id];
            if (r) return { ...e, data: {
                ...e.data,
                computedPolyline: r.polyline,
                computedJumps: r.jumps,
                computedPoints: r.points,
                computedBranches: r.branchPoints,
                routeValid: r.validation.valid,
                routeErrors: r.validation.errors,
                readabilityScore: r.readability.overall,
                readabilityIssues: r.readability.issues,
                locked: lockManager.isEdgeLocked(e.id),
                debugOverlay,
            }};
            return e;
        }));

        if (result.globalReadability.overall < 70) {
            console.warn(`[WiringPipeline] Global readability: ${result.globalReadability.overall}/100`,
                result.globalReadability.issues.map(i => i.description));
        }
    }, [getNodes, setEdges, debugOverlay]);

    const requestRoute = useCallback((req: RouteRequest) => {
        requestsRef.current[req.id] = req;
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(executeRouting, 50);
    }, [executeRouting]);

    const removeRoute = useCallback((id: string) => {
        delete requestsRef.current[id];
        // Trigger immediate re-render of overlay if needed
        executeRouting();
    }, [executeRouting]);

    const triggerBeautify = useCallback((options?: BeautifyOptions) => {
        executeRouting(options);
    }, [executeRouting]);

    const lockEdge = useCallback((id: string) => {
        lockManager.lockEdge(id);
        executeRouting();
    }, [executeRouting]);

    const unlockEdge = useCallback((id: string) => {
        lockManager.unlockEdge(id);
        executeRouting();
    }, [executeRouting]);

    const resetWiring = useCallback(() => {
        lockManager.clearAll();
        executeRouting();
    }, [executeRouting]);

    const isEdgeLocked = useCallback((id: string) => lockManager.isEdgeLocked(id), []);

    const lockBranch = useCallback((netId: string, pos: Point) => {
        lockManager.lockBranch(netId, pos);
        executeRouting();
    }, [executeRouting]);

    const setManualPoints = useCallback((edgeId: string, points: Point[]) => {
        lockManager.setManualPoints(edgeId, points);
        executeRouting();
    }, [executeRouting]);

    const toggleJumpPreference = useCallback((id1: string, id2: string) => {
        lockManager.toggleJumpPreference(id1, id2);
        executeRouting();
    }, [executeRouting]);

    const expandFanout = useCallback((edgeId: string) => {
        // Implementation stub — will trigger local beautify with spacing bias
        executeRouting({ edgeIds: [edgeId], spacingBias: 1.2 } as any);
    }, [executeRouting]);

    const compactFanout = useCallback((edgeId: string) => {
        executeRouting({ edgeIds: [edgeId], spacingBias: 0.8 } as any);
    }, [executeRouting]);

    const reorderLanes = useCallback((edgeId: string) => {
        executeRouting({ edgeIds: [edgeId], laneBias: true } as any);
    }, [executeRouting]);

    const applyPreview = useCallback(() => {
        beautifyController.applyPreview();
        executeRouting();
    }, [executeRouting]);

    const revertPreview = useCallback(() => {
        beautifyController.revertPreview();
        executeRouting();
    }, [executeRouting]);

    return (
        <RoutingContext.Provider value={{ 
            requestRoute, removeRoute, debugOverlay, setDebugOverlay, lastReadability, 
            triggerBeautify, lastResult, lockEdge, unlockEdge, resetWiring, isEdgeLocked,
            lockBranch, setManualPoints, toggleJumpPreference,
            expandFanout, compactFanout, reorderLanes,
            applyPreview, revertPreview, isPreviewing: beautifyController.isPreviewing(),
            fanoutZones, obstacles
        }}>
            {children}
        </RoutingContext.Provider>
    );
}
