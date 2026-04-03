import type { 
  BeautifiedRoute, 
  BeautifyOptions, 
  WiringPipelineResult, 
  Rect 
} from '../model/WiringTypes';
import { runWiringPipeline } from '../WiringPipeline';
import { lockManager } from './RouteLockManager';

interface BeautifyState {
  originalRoutes: Record<string, BeautifiedRoute>;
  previewRoutes: Record<string, BeautifiedRoute> | null;
  activeOptions: BeautifyOptions | null;
}

/**
 * BeautifyController — Orchestrates the semi-auto workflow.
 * Handles "Selected", "Nearby", and "All" scopes.
 * Implements Preview / Apply / Revert.
 */
class BeautifyController {
  private state: BeautifyState = {
    originalRoutes: {},
    previewRoutes: null,
    activeOptions: null,
  };

  // --- Scoping ---

  /** Beautify currently selected edge(s) */
  async previewSelected(edgeIds: string[], currentRoutes: Record<string, BeautifiedRoute>, nodes: any[]) {
    this.state.originalRoutes = { ...currentRoutes };
    this.state.activeOptions = {
      edgeIds,
      region: null,
      respectLocks: true,
      targetScore: 90,
      maxIterations: 5,
    };
    
    return this.runPreview(nodes, currentRoutes);
  }

  /** Beautify edges within or intersecting a bounding box */
  async previewNearby(region: Rect, currentRoutes: Record<string, BeautifiedRoute>, nodes: any[]) {
    this.state.originalRoutes = { ...currentRoutes };
    this.state.activeOptions = {
      edgeIds: null,
      region,
      respectLocks: true,
      targetScore: 90,
      maxIterations: 5,
    };

    return this.runPreview(nodes, currentRoutes);
  }

  /** Beautify all unlocked edges */
  async previewAll(currentRoutes: Record<string, BeautifiedRoute>, nodes: any[]) {
    this.state.originalRoutes = { ...currentRoutes };
    this.state.activeOptions = {
      edgeIds: null,
      region: null,
      respectLocks: true,
      targetScore: 90,
      maxIterations: 5,
    };

    return this.runPreview(nodes, currentRoutes);
  }

  private runPreview(nodes: any[], currentRoutes: Record<string, BeautifiedRoute>): WiringPipelineResult {
    if (!this.state.activeOptions) throw new Error("No active beautify session");

    // Convert currentRoutes back to NetEdge format for the pipeline
    const edges = Object.values(currentRoutes).map(r => ({
      id: r.edgeId,
      netId: r.netId,
      // Note: We need the full source/target data here, 
      // but the pipeline usually pulls this from the component graph.
    }));

    // Execute the pipeline with the specific beautify options
    const result = runWiringPipeline(nodes, edges as any, true, this.state.activeOptions);
    
    // Filter out locked routes from the result to ensure they are PRESERVED
    const filteredRoutes = { ...this.state.originalRoutes };
    Object.keys(result.routes).forEach(id => {
      if (!lockManager.isEdgeLocked(id)) {
        filteredRoutes[id] = result.routes[id];
      }
    });

    this.state.previewRoutes = filteredRoutes;
    return { ...result, routes: filteredRoutes };
  }

  // --- State Transitions ---

  applyPreview(): Record<string, BeautifiedRoute> {
    if (!this.state.previewRoutes) return this.state.originalRoutes;
    
    const finalRoutes = { ...this.state.previewRoutes };
    this.state.previewRoutes = null;
    this.state.activeOptions = null;
    return finalRoutes;
  }

  revertPreview(): Record<string, BeautifiedRoute> {
    const original = { ...this.state.originalRoutes };
    this.state.previewRoutes = null;
    this.state.originalRoutes = {};
    this.state.activeOptions = null;
    return original;
  }

  isPreviewing(): boolean {
    return this.state.previewRoutes !== null;
  }
}

export const beautifyController = new BeautifyController();
