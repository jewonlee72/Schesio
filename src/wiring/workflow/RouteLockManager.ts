import type { Point } from '../model/WiringTypes';

const STORAGE_KEY = 'schesio_route_locks';

interface LockState {
  lockedEdges: string[];
  manualPoints: Record<string, Point[]>;
  lockedBranches: Record<string, Point[]>; 
  jumpPreferences: Record<string, 'above' | 'below' | 'none'>;
}

export class RouteLockManager {
  private state: LockState = {
    lockedEdges: [],
    manualPoints: {},
    lockedBranches: {},
    jumpPreferences: {}
  };

  constructor() {
    this.load();
  }

  private load() {
    try {
      if (typeof localStorage === 'undefined') return;
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        this.state = JSON.parse(saved);
      }
    } catch (e) {
      console.error('[RouteLockManager] Failed to load state:', e);
    }
  }

  private save() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error('[RouteLockManager] Failed to save state:', e);
    }
  }

  isEdgeLocked(edgeId: string): boolean {
    return this.state.lockedEdges.includes(edgeId);
  }

  lockEdge(edgeId: string) {
    if (!this.isEdgeLocked(edgeId)) {
      this.state.lockedEdges.push(edgeId);
      this.save();
    }
  }

  unlockEdge(edgeId: string) {
    this.state.lockedEdges = this.state.lockedEdges.filter(id => id !== edgeId);
    delete this.state.manualPoints[edgeId];
    this.save();
  }

  setManualPoints(edgeId: string, points: Point[]) {
    this.state.manualPoints[edgeId] = points;
    if (!this.isEdgeLocked(edgeId)) this.state.lockedEdges.push(edgeId);
    this.save();
  }

  getManualPoints(edgeId: string): Point[] | undefined {
    return this.state.manualPoints[edgeId];
  }

  lockBranch(netId: string, pos: Point) {
    if (!this.state.lockedBranches[netId]) this.state.lockedBranches[netId] = [];
    this.state.lockedBranches[netId].push(pos);
    this.save();
  }

  isBranchLockedAt(netId: string, pos: Point): boolean {
    const branches = this.state.lockedBranches[netId] || [];
    return branches.some(b => Math.abs(b.x - pos.x) < 1 && Math.abs(b.y - pos.y) < 1);
  }

  setJumpPreference(edgeId1: string, edgeId2: string, pref: 'above' | 'below' | 'none') {
    const key = [edgeId1, edgeId2].sort().join(':');
    this.state.jumpPreferences[key] = pref;
    this.save();
  }

  getJumpPreference(edgeId1: string, edgeId2: string): 'above' | 'below' | 'none' {
    const key = [edgeId1, edgeId2].sort().join(':');
    return this.state.jumpPreferences[key] || 'above';
  }

  toggleJumpPreference(id1: string, id2: string) {
    const current = this.getJumpPreference(id1, id2);
    const next: Record<string, 'above' | 'below' | 'none'> = {
        'above': 'below', 'below': 'none', 'none': 'above'
    };
    this.setJumpPreference(id1, id2, next[current]);
  }

  clearAll() {
    this.state = { lockedEdges: [], manualPoints: {}, lockedBranches: {}, jumpPreferences: {} };
    this.save();
  }
}

export const lockManager = new RouteLockManager();
