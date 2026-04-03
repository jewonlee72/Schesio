import React, { useState } from 'react';
import { useRouting } from '../context/RoutingContext';
import { HelpCircle, Trash2 } from 'lucide-react';
import OnboardingOverlay from './OnboardingOverlay';

/**
 * BeautifyToolbar — Floating UI for wiring beautification controls.
 */
export default function BeautifyToolbar() {
  const { 
    triggerBeautify, debugOverlay, setDebugOverlay, 
    resetWiring, lastReadability,
    applyPreview, revertPreview, isPreviewing 
  } = useRouting();
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-50">
      <div className="flex bg-white/90 backdrop-blur border border-zinc-200 shadow-lg rounded-full px-4 py-2 items-center gap-4">
        {/* Readability Score Badge */}
        {lastReadability && (
          <div className="flex flex-col items-center">
             <span className="text-[10px] uppercase font-bold text-zinc-400">Readability</span>
             <span className={`text-sm font-bold ${lastReadability.overall >= 80 ? 'text-green-600' : 'text-orange-600'}`}>
                {lastReadability.overall}%
             </span>
          </div>
        )}

        <div className="w-[1px] h-6 bg-zinc-200" />

        {/* Action Buttons */}
        {!isPreviewing ? (
          <>
            <button 
              onClick={() => triggerBeautify()}
              className="px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-full hover:bg-blue-700 transition"
            >
              Beautify All
            </button>
            <button 
              onClick={() => setDebugOverlay(!debugOverlay)}
              className={`px-3 py-1.5 text-sm font-medium rounded-full transition ${debugOverlay ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
            >
              {debugOverlay ? 'Hide Truth' : 'Show Truth'}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-blue-600 mr-2 animate-pulse">PREVIEW MODE</span>
            <button 
              onClick={applyPreview}
              className="px-3 py-1.5 bg-green-600 text-white text-sm font-medium rounded-full hover:bg-green-700 shadow-sm"
            >
              Apply
            </button>
            <button 
              onClick={revertPreview}
              className="px-3 py-1.5 bg-rose-500 text-white text-sm font-medium rounded-full hover:bg-rose-600 shadow-sm"
            >
              Revert
            </button>
          </div>
        )}

        <div className="w-[1px] h-6 bg-zinc-200" />
        
        <button
          onClick={resetWiring}
          title="Reset All Wiring (Clear Locks)"
          className="p-2 hover:bg-red-50 text-zinc-500 hover:text-red-600 rounded-md transition-colors"
        >
          <Trash2 className="w-5 h-5" />
        </button>

        <button 
          onClick={() => setIsHelpOpen(true)}
          title="How it works"
          className="p-2 hover:bg-zinc-100 text-zinc-500 rounded-md transition-colors"
        >
          <HelpCircle className="w-5 h-5" />
        </button>
      </div>

      <OnboardingOverlay isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  );
}
