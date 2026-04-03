/**
 * WiringTypes.ts — Canonical shared types for the entire wiring pipeline.
 * 
 * This is the SINGLE SOURCE OF TRUTH for type contracts.
 * Every layer (routing, beautification, presentation, validation) imports from here.
 */

/* ═══════════════════════════════════════════════
   Geometry Primitives
   ═══════════════════════════════════════════════ */
export type Point = { x: number; y: number };

export type Rect = { x: number; y: number; w: number; h: number };

export type Segment = {
  p1: Point;
  p2: Point;
  isHoriz: boolean;
};

export type PinSide = 'left' | 'right' | 'top' | 'bottom';

/* ═══════════════════════════════════════════════
   Pin & Component Model
   ═══════════════════════════════════════════════ */
export interface PinAnchor {
  /** Unique pin identifier within the component */
  pinId: string;
  /** Parent component/node ID */
  nodeId: string;
  /** Exact world-coordinate center of the pin */
  pos: Point;
  /** Legal exit/entry side */
  side: PinSide;
  /** Index along the side (0 = first pin, ascending in Y for L/R, X for T/B) */
  sideIndex: number;
  /** Total pin count on this side of this component */
  sidePinCount: number;
}

export interface ComponentGeometry {
  nodeId: string;
  /** Component body bounding box in world coordinates */
  bodyRect: Rect;
  /** All pin anchors for this component */
  pins: PinAnchor[];
}

/* ═══════════════════════════════════════════════
   Net / Connectivity
   ═══════════════════════════════════════════════ */
export type NetId = string;

export interface NetEdge {
  edgeId: string;
  netId: NetId;
  sourcePin: PinAnchor;
  targetPin: PinAnchor;
}

/* ═══════════════════════════════════════════════
   Obstacle Model
   ═══════════════════════════════════════════════ */
export interface Obstacle {
  nodeId: string;
  /** Hard keepout — route must not penetrate */
  hardRect: Rect;
  /** Soft readability zone — routes should avoid for beauty */
  softRect: Rect;
}

/* ═══════════════════════════════════════════════
   Fanout Zone
   ═══════════════════════════════════════════════ */
export interface FanoutZone {
  nodeId: string;
  side: PinSide;
  /** Protected rectangle outside component edge */
  rect: Rect;
  /** Pin anchors in this zone */
  pins: PinAnchor[];
  /** Depth of the fanout zone (may expand for dense pins) */
  depth: number;
}

/* ═══════════════════════════════════════════════
   Pin Stubs
   ═══════════════════════════════════════════════ */
export interface PinStub {
  pin: PinAnchor;
  /** Start point (exact pin center) */
  start: Point;
  /** End point (stub exit, staggered per index) */
  end: Point;
  /** Stub length (varies by pin index) */
  length: number;
}

/* ═══════════════════════════════════════════════
   Route Skeleton (raw valid route, pre-beautification)
   ═══════════════════════════════════════════════ */
export interface RouteSkeleton {
  edgeId: string;
  netId: NetId;
  /** Full path from pin A to pin B, including stubs */
  points: Point[];
  /** Source pin stub */
  sourceStub: PinStub;
  /** Target pin stub */
  targetStub: PinStub;
  /** Whether the raw route passes validation */
  valid: boolean;
  /** Validation errors if any */
  errors: string[];
  /** Points manually dragged/fixed by user */
  manualPoints?: Point[];
}

/* ═══════════════════════════════════════════════
   Beautified Route (post-beautification)
   ═══════════════════════════════════════════════ */
export interface BeautifiedRoute {
  edgeId: string;
  netId: NetId;
  /** Beautified path points (always orthogonal) */
  points: Point[];
  /** SVG polyline path string */
  polyline: string;
  /** Jump decorations at non-connected crossings */
  jumps: JumpDecoration[];
  /** Branch points along this route */
  branchPoints: BranchPoint[];
  /** Locked by user (skip future beautification) */
  locked: boolean;
  /** Validation result */
  validation: ValidationResult;
  /** Readability score */
  readability: ReadabilityScore;
  /** Points manually dragged/fixed by user */
  manualPoints?: Point[];
}

/* ═══════════════════════════════════════════════
   Jump Decoration (overlay-only, not topology)
   ═══════════════════════════════════════════════ */
export interface JumpDecoration {
  /** Center of the jump arc */
  pos: Point;
  /** Direction of the "jumping" wire segment (1=LtR, -1=RtL) */
  dir: number;
  /** Radius of the arc */
  radius: number;
  /** ID of the other wire being crossed */
  crossingEdgeId: string;
  /** User preference: 'above' (jumps over), 'below' (jumps under/gap), 'none' (suppress) */
  userPreference?: 'above' | 'below' | 'none';
}

/* ═══════════════════════════════════════════════
   Branch Point
   ═══════════════════════════════════════════════ */
export interface BranchPoint {
  pos: Point;
  /** Whether a junction dot is required */
  needsJunctionDot: boolean;
  /** Edge IDs that meet at this point */
  edgeIds: string[];
  /** User locked this branch position */
  isLocked?: boolean;
}

/* ═══════════════════════════════════════════════
   Readability Scoring
   ═══════════════════════════════════════════════ */
export interface ReadabilityIssue {
  type:
    | 'shared_trunk'        // distinct nets look like one trunk
    | 'body_hugging'        // wire runs too close to body
    | 'compressed_fanout'   // pin exits merge too early
    | 'crowded_jumps'       // too many jumps in small area
    | 'cramped_branch'      // branchpoint too close to body/fanout
    | 'looks_like_short'    // visually implies incorrect short
    | 'ambiguous_crossing'  // crossing without jump or junction
    | 'long_detour';        // unnecessarily circuitous route
  /** Location of the issue */
  location: Point;
  /** Description of the issue */
  description: string;
  severity: 'warning' | 'error';
  /** Affected edge IDs */
  edgeIds: string[];
  /** Optional suggestion for how to fix the issue */
  suggestion?: string;
}

export interface ReadabilityScore {
  /** 0-100, higher is better */
  overall: number;
  /** Individual metric scores */
  metrics: {
    wireSpacing: number;
    fanoutClarity: number;
    branchClarity: number;
    jumpElegance: number;
    traceability: number;
    bodyDistance: number;
  };
  issues: ReadabilityIssue[];
}

/* ═══════════════════════════════════════════════
   Validation
   ═══════════════════════════════════════════════ */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  checks: {
    endpointsOnPins: boolean;
    allOrthogonal: boolean;
    noBodyPenetration: boolean;
    noBranchInFanout: boolean;
    jumpsAreOverlayOnly: boolean;
    legalPinEntry: boolean;
  };
}

/* ═══════════════════════════════════════════════
   Beautification Options
   ═══════════════════════════════════════════════ */
export interface BeautifyOptions {
  edgeIds?: string[] | null;
  region?: Rect | null;
  jumpPreferences?: Record<string, 'above' | 'below' | 'none'>;
  respectLocks: boolean;
  lockedEdges?: string[];
  manualPoints?: Record<string, Point[]>;
  targetScore?: number;
  maxIterations?: number;
  spacingBias?: number;
  laneBias?: boolean;
}

/* ═══════════════════════════════════════════════
   Pipeline Result (full output of the engine)
   ═══════════════════════════════════════════════ */
export interface WiringPipelineResult {
  routes: Record<string, BeautifiedRoute>;
  globalReadability: ReadabilityScore;
  /** Total processing time in ms */
  processingTimeMs: number;
}

/* ═══════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════ */
export const WIRING_CONSTANTS = {
  GRID: 20,
  BASE_STUB: 40,
  LANE_SPACE: 12,
  HARD_CLEARANCE: 20,
  SOFT_CLEARANCE: 40,
  FANOUT_BASE_DEPTH: 60,
  FANOUT_PER_PIN_DEPTH: 12,
  FANOUT_MAX_DEPTH: 160,
  JUMP_RADIUS: 6,
  JUMP_MIN_SPACING: 20,
  MIN_WIRE_SPACING: 10,
  BRANCH_MIN_BODY_DISTANCE: 30,
  BRANCH_MIN_FANOUT_DISTANCE: 20,
  BODY_HUG_THRESHOLD: 15,
  BODY_HUG_MIN_LENGTH: 40,
  SHARED_TRUNK_THRESHOLD: 3,
  SHARED_TRUNK_MIN_LENGTH: 20,
  MAX_ASTAR_ITERATIONS: 5000,
  MAX_GRID_CELLS: 50000,
} as const;
