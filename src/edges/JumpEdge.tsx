import { useEffect, useState } from 'react';
import type { Point } from '../wiring/model/WiringTypes';
import { type EdgeProps, Position, useReactFlow } from '@xyflow/react';
import { useRouting } from '../context/RoutingContext';
import type { JumpDecoration, BranchPoint } from '../wiring/model/WiringTypes';
import { simplifyPath, snapPath, snap } from '../wiring/utils/PathUtils';

export default function JumpEdge({
  id, source, target,
  sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition,
  style = {}, markerEnd, markerStart, data, selected
}: EdgeProps) {
  const { 
    requestRoute, removeRoute, lockEdge, unlockEdge, isEdgeLocked,
    lockBranch, setManualPoints, toggleJumpPreference
  } = useRouting();
  const { screenToFlowPosition } = useReactFlow();

  const [dragState, setDragState] = useState<{ active: boolean; type: 'branch' | 'segment'; index?: number; startPos: Point; currentPos: Point } | null>(null);
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [tempPoints, setTempPoints] = useState<Point[] | null>(null);

  useEffect(() => {
    if (!dragState) {
      setTempPoints(null);
      return;
    }

    const onMouseMove = (e: MouseEvent) => {
      const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      setDragState(prev => prev ? { ...prev, currentPos: flowPos } : null);

      if (dragState.type === 'segment') {
        const pts = (data as any)?.computedPoints as Point[];
        if (pts && dragState.index !== undefined) {
          const idx = dragState.index;
          const newPts = pts.map(p => ({ ...p }));
          const isHorizontal = Math.abs(pts[idx].y - pts[idx+1].y) < 0.1;
          
          if (idx === 0) {
            // DRAGGING FIRST SEGMENT: Insert a corner to keep Pin fixed
            const p0 = pts[0];
            const p1 = pts[1];
            if (isHorizontal) {
                // Pin -> (V) -> Corner(p0.x, newY) -> (H) -> Corner(p1.x, newY) -> ...
                const newY = flowPos.y;
                const splitPts = [
                  { x: p0.x, y: p0.y },
                  { x: p0.x, y: newY },
                  { x: p1.x, y: newY },
                  ...pts.slice(2)
                ];
                setTempPoints(splitPts);
            } else {
                // Pin -> (H) -> Corner(newX, p0.y) -> (V) -> Corner(newX, p1.y) -> ...
                const newX = flowPos.x;
                const splitPts = [
                  { x: p0.x, y: p0.y },
                  { x: newX, y: p0.y },
                  { x: newX, y: p1.y },
                  ...pts.slice(2)
                ];
                setTempPoints(splitPts);
            }
          } else if (idx === pts.length - 2) {
            // DRAGGING LAST SEGMENT: Insert a corner before the last pin
            const pLast = pts[pts.length - 1];
            const pPrev = pts[pts.length - 2];
            if (isHorizontal) {
                const newY = flowPos.y;
                const splitPts = [
                  ...pts.slice(0, pts.length - 2),
                  { x: pPrev.x, y: newY },
                  { x: pLast.x, y: newY },
                  { x: pLast.x, y: pLast.y }
                ];
                setTempPoints(splitPts);
            } else {
                const newX = flowPos.x;
                const splitPts = [
                  ...pts.slice(0, pts.length - 2),
                  { x: newX, y: pPrev.y },
                  { x: newX, y: pLast.y },
                  { x: pLast.x, y: pLast.y }
                ];
                setTempPoints(splitPts);
            }
          } else {
            // INTERNAL SEGMENT: Normal shift
            const newY = isHorizontal ? flowPos.y : undefined;
            const newX = !isHorizontal ? flowPos.x : undefined;
            
            if (isHorizontal && newY !== undefined) {
              newPts[idx].y = newY;
              newPts[idx+1].y = newY;
            } else if (!isHorizontal && newX !== undefined) {
              newPts[idx].x = newX;
              newPts[idx+1].x = newX;
            }
            setTempPoints(newPts);
          }
        }
      }
 else if (dragState.type === 'branch') {
        // ... handled by lockBranch on mouseUp ...
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      const finalFlowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      
      if (dragState.type === 'branch') {
        lockBranch(id, finalFlowPos);
      } else if (dragState.type === 'segment') {
        const currentTemp = tempPoints;
        if (currentTemp) {
          // Snap points to grid and simplify collinear segments
          let finalized = snapPath(currentTemp);
          // FORCE CLAMP to actual pins (sourceX/Y, targetX/Y)
          finalized[0] = { x: snap(sourceX), y: snap(sourceY) };
          finalized[finalized.length - 1] = { x: snap(targetX), y: snap(targetY) };
          
          finalized = simplifyPath(finalized);
          setManualPoints(id, finalized);
        }
      }
      setDragState(null);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [dragState, lockBranch]);

  const sPos = sourcePosition || Position.Right;
  const tPos = targetPosition || Position.Left;

  const isLocked = isEdgeLocked(id);

  useEffect(() => {
    requestRoute({
      id, sourceX, sourceY, targetX, targetY,
      sourcePos: sPos, targetPos: tPos,
      sourceNodeId: source, targetNodeId: target
    });
    return () => removeRoute(id);
  }, [id, source, target, sourceX, sourceY, targetX, targetY, sPos, tPos, requestRoute, removeRoute]);

  const polyline = tempPoints ? buildPolyline(tempPoints) : (data as any)?.computedPolyline as string | undefined;
  const jumps = ((data as any)?.computedJumps || []) as JumpDecoration[];
  const branches = ((data as any)?.computedBranches || []) as BranchPoint[];
  const routeValid = (data as any)?.routeValid as boolean | undefined;
  const readabilityScore = (data as any)?.readabilityScore as number | undefined;
  const showDebug = (data as any)?.debugOverlay === true;

  const fallbackPath = `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
  const wirePath = polyline || fallbackPath;
  const wireColor = style.stroke || '#3b82f6';
  
  // Use selected color but add a visual indicator if invalid
  const strokeColor = wireColor;
  const isInvalid = routeValid === false;
  const strokeDasharray = isInvalid ? '4 2' : undefined;
  const errorGlow = isInvalid ? 'drop-shadow(0 0 2px #ef4444)' : undefined;

  const showDebugOverlay = showDebug && (data as any)?.computedPoints;

  return (
    <g>
      {/* Wire: pure orthogonal polyline */}
      <path
        d={wirePath}
        fill="none" strokeWidth={2} stroke={strokeColor as string}
        strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray={strokeDasharray}
        markerEnd={markerEnd as string} markerStart={markerStart as string}
        style={{ 
          pointerEvents: 'visibleStroke', 
          cursor: 'pointer', 
          stroke: strokeColor as string,
          filter: errorGlow
        }}
        className={selected ? 'react-flow__edge-path selected' : 'react-flow__edge-path'}
        onClick={(e) => {
          if (e.shiftKey) {
            isLocked ? unlockEdge(id) : lockEdge(id);
          }
        }}
      />
      {/* Hit area */}
      <path d={wirePath} fill="none" strokeWidth={12} stroke="transparent" style={{ pointerEvents: 'visibleStroke', cursor: 'pointer' }} />

      {/* Jump decorations */}
      {jumps.map((j, i) => {
        const R = j.radius || 6;
        if (!j?.pos) return null;
        return (
          <g key={`j-${i}`} 
            style={{ cursor: 'pointer', pointerEvents: 'auto' }} 
            onClick={(e) => {
              e.stopPropagation();
              toggleJumpPreference(id, j.crossingEdgeId);
            }}
            onMouseEnter={() => selected && setHoverHint('Click to Flip Jump')}
            onMouseLeave={() => setHoverHint(null)}
          >
            <line x1={j.pos.x - R - 1} y1={j.pos.y} x2={j.pos.x + R + 1} y2={j.pos.y}
              stroke="white" strokeWidth={4} />
            <path
              d={`M ${j.pos.x - R * j.dir} ${j.pos.y} A ${R} ${R} 0 0 ${j.dir > 0 ? 0 : 1} ${j.pos.x + R * j.dir} ${j.pos.y}`}
              fill="none" stroke={strokeColor as string} strokeWidth={2} strokeLinecap="round" />
            
            {selected && (
              <circle cx={j.pos.x} cy={j.pos.y} r={R + 2} fill="transparent" stroke="rgba(59, 130, 246, 0.2)" strokeDasharray="2 2" />
            )}
          </g>
        );
      })}

      {/* Branch points: junction dots for shared net convergence */}
      {branches.map((b, i) => (
        (b?.needsJunctionDot && b.pos) ? (
          <g key={`b-${i}`} 
            style={{ cursor: selected ? 'move' : 'default', pointerEvents: selected ? 'auto' : 'none' }}
            onMouseDown={(e) => {
               if (!selected) return;
               e.stopPropagation();
               setDragState({ active: true, type: 'branch', index: i, startPos: b.pos, currentPos: b.pos });
            }}
          >
             <circle cx={b.pos.x} cy={b.pos.y} r={3.5} fill={strokeColor as string} stroke="white" strokeWidth={1} />
             {selected && (
               <>
                 <circle cx={b.pos.x} cy={b.pos.y} r={8} fill="transparent" stroke="rgba(59, 130, 246, 0.4)" strokeDasharray="2 2" 
                   onMouseEnter={() => setHoverHint('Drag to Move Junction')}
                   onMouseLeave={() => setHoverHint(null)}
                 />
                 <g transform={`translate(${b.pos.x}, ${b.pos.y + 12})`}>
                    <rect x="-35" y="-6" width="70" height="12" rx="4" fill="rgba(59, 130, 246, 0.9)" />
                    <text textAnchor="middle" y="3" fill="white" fontSize="8" fontWeight="bold">ADJUST BRANCH</text>
                 </g>
               </>
             )}
          </g>
        ) : null
      ))}

      {/* Lock status indicator */}
      {isLocked && (
         <g transform={`translate(${(sourceX + targetX) / 2}, ${(sourceY + targetY) / 2 - 15})`} style={{ pointerEvents: 'none' }}>
           <rect x="-8" y="-8" width="16" height="16" rx="4" fill="#fbbf24" stroke="white" strokeWidth="1" />
           <path d="M -3 0 L -3 -2 A 3 3 0 0 1 3 -2 L 3 0 M -4 0 L 4 0 L 4 4 L -4 4 Z" fill="none" stroke="white" strokeWidth="1" transform="scale(0.8) translate(0, -1)" />
         </g>
      )}

      {/* Hover Hint Label */}
      {hoverHint && (
        <g transform={`translate(${(sourceX + targetX) / 2}, ${Math.min(sourceY, targetY) - 20})`}>
          <rect x="-50" y="-10" width="100" height="20" rx="4" fill="rgba(39, 39, 42, 0.9)" />
          <text textAnchor="middle" y="4" fill="white" fontSize="10" fontWeight="medium">{hoverHint}</text>
        </g>
      )}

      {/* Segment Handles (Corridor Shifting) */}
      {selected && (() => {
        const pts = (data as any)?.computedPoints;
        if (!Array.isArray(pts) || pts.length < 2) return null;
        const handles = [];
        for (let i = 0; i < pts.length - 1; i++) {
          // NO LONGER SKIPPING segments connected to pins!

          const p1 = pts[i], p2 = pts[i+1];
          const isHorizontal = Math.abs(p1.y - p2.y) < 0.1;
          const len = Math.abs(p1.x - p2.x) + Math.abs(p1.y - p2.y);
          if (len < 10) continue; // too short

          const midX = (p1.x + p2.x) / 2;
          const midY = (p1.y + p2.y) / 2;

          handles.push(
            <g key={`seg-${i}`} 
               style={{ cursor: isHorizontal ? 'ns-resize' : 'ew-resize', pointerEvents: 'auto' }}
               onMouseDown={(e) => {
                 e.stopPropagation();
                 setDragState({ active: true, type: 'segment', index: i, startPos: { x: midX, y: midY }, currentPos: { x: midX, y: midY } });
               }}
               onMouseEnter={() => setHoverHint(isHorizontal ? 'Drag to Shift Corridor (Vertical)' : 'Drag to Shift Corridor (Horizontal)')}
               onMouseLeave={() => setHoverHint(null)}
            >
              <rect x={midX - 10} y={midY - 4} width="20" height="8" rx="2" fill="white" stroke={wireColor as string} strokeWidth="1" />
              <line x1={midX - 6} y1={midY - 2} x2={midX + 6} y2={midY - 2} stroke={wireColor as string} strokeWidth="1" />
              <line x1={midX - 6} y1={midY + 2} x2={midX + 6} y2={midY + 2} stroke={wireColor as string} strokeWidth="1" />
            </g>
          );
        }
        return handles;
      })()}

      {/* Debug truth overlay */}
      {showDebugOverlay && (
        <g style={{ pointerEvents: 'none' }}>
          <circle cx={sourceX} cy={sourceY} r={4} fill="lime" stroke="darkgreen" strokeWidth={1} />
          <circle cx={targetX} cy={targetY} r={4} fill="lime" stroke="darkgreen" strokeWidth={1} />
          {(() => {
            const pts = (data as any)?.computedPoints;
            if (!Array.isArray(pts) || pts.length < 2) return null;
            const p1 = pts[1];
            const p2 = pts[pts.length - 2];
            if (!p1 || !p2) return null;
            return (
              <>
                <circle cx={p1.x} cy={p1.y} r={3} fill="orange" />
                <circle cx={p2.x} cy={p2.y} r={3} fill="orange" />
              </>
            );
          })()}
          {readabilityScore !== undefined && (
            <text x={sourceX + 10} y={sourceY - 20} fill={readabilityScore >= 70 ? '#22c55e' : '#ef4444'} fontSize="8">R:{readabilityScore}</text>
          )}
        </g>
      )}
    </g>
  );
}

function buildPolyline(pts: Point[]): string {
  if (pts.length === 0) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i].x} ${pts[i].y}`;
  }
  return d;
}
