import { useRouting } from '../context/RoutingContext';
import { Lock, Unlock, Sparkles, MoveHorizontal, Maximize, Minimize } from 'lucide-react';

interface Props {
  selectedEdgeId: string | null;
}

/**
 * SelectionInspector — Floating panel for context-aware wiring controls.
 */
export default function SelectionInspector({ selectedEdgeId }: Props) {
  const { 
    lastResult, lockEdge, unlockEdge, isEdgeLocked, triggerBeautify,
    expandFanout, compactFanout, reorderLanes
  } = useRouting();

  if (!selectedEdgeId) return null;

  const route = lastResult?.routes[selectedEdgeId];
  const locked = isEdgeLocked(selectedEdgeId);
  const issues = route?.readability.issues || [];

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50">
      <div className="bg-white/95 backdrop-blur-md border border-zinc-200 shadow-2xl rounded-2xl p-3 flex flex-col gap-3 min-w-[320px]">
        {/* Header */}
        <div className="flex items-center justify-between px-1">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold text-zinc-400">Selected Wire</span>
            <span className="text-xs font-mono text-zinc-600">{selectedEdgeId}</span>
          </div>
          {route && (
            <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${route.readability.overall >= 80 ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
              SCORE: {route.readability.overall}%
            </div>
          )}
        </div>

        <div className="h-[1px] bg-zinc-100 w-full" />

        {/* Primary Actions */}
        <div className="flex items-center gap-2">
          {!locked ? (
            <button 
              onClick={() => lockEdge(selectedEdgeId)}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-lg text-sm font-medium transition"
            >
              <Lock size={14} /> Lock Route
            </button>
          ) : (
            <button 
              onClick={() => unlockEdge(selectedEdgeId)}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-sm font-medium border border-amber-200 transition"
            >
              <Unlock size={14} /> Unlock
            </button>
          )}
          
          <button 
            onClick={() => triggerBeautify({ edgeIds: [selectedEdgeId], respectLocks: true })}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition shadow-sm"
          >
            <Sparkles size={14} /> Beautify
          </button>
        </div>

        {/* Layout Tweaks */}
        <div className="grid grid-cols-3 gap-2">
           <button 
             onClick={() => expandFanout?.(selectedEdgeId)}
             title="Increase spacing at fanout"
             className="flex flex-col items-center gap-1 p-2 hover:bg-zinc-50 rounded-lg border border-zinc-100 transition group"
           >
              <Maximize size={16} className="text-zinc-400 group-hover:text-zinc-600" />
              <span className="text-[10px] font-medium text-zinc-500">Expand</span>
           </button>
           <button 
             onClick={() => compactFanout?.(selectedEdgeId)}
             title="Decrease spacing at fanout"
             className="flex flex-col items-center gap-1 p-2 hover:bg-zinc-50 rounded-lg border border-zinc-100 transition group"
           >
              <Minimize size={16} className="text-zinc-400 group-hover:text-zinc-600" />
              <span className="text-[10px] font-medium text-zinc-500">Compact</span>
           </button>
           <button 
             onClick={() => reorderLanes?.(selectedEdgeId)}
             title="Switch lane priority"
             className="flex flex-col items-center gap-1 p-2 hover:bg-zinc-50 rounded-lg border border-zinc-100 transition group"
           >
              <MoveHorizontal size={16} className="text-zinc-400 group-hover:text-zinc-600" />
              <span className="text-[10px] font-medium text-zinc-500">Shift</span>
           </button>
        </div>

        {/* Issues List */}
        {issues.length > 0 && (
          <div className="bg-red-50/50 rounded-lg p-2 flex flex-col gap-1 border border-red-100">
            <span className="text-[9px] font-bold text-red-400 uppercase">Suggestions</span>
            {issues.slice(0, 2).map((iss, i) => (
              <div key={i} className="text-[11px] text-red-700 flex gap-2">
                <span className="opacity-50">•</span>
                <span>{iss.description}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {/* Help Hint */}
      <div className="mt-2 text-center">
        <span className="text-[10px] text-zinc-400 font-medium italic">Tip: Drag the junction dots directly on the wire to adjust path</span>
      </div>
    </div>
  );
}
