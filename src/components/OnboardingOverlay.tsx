import { X, MousePointer2, Sparkles, Move, Lock } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * OnboardingOverlay — Visual guide for the semi-auto workflow.
 */
export default function OnboardingOverlay({ isOpen, onClose }: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-900/40 backdrop-blur-sm p-6">
      <div className="bg-white shadow-2xl rounded-3xl max-w-lg w-full overflow-hidden border border-zinc-200">
        <div className="bg-blue-600 p-6 flex justify-between items-center text-white">
          <div className="flex items-center gap-3">
            <Sparkles size={24} />
            <h2 className="text-xl font-bold tracking-tight">Schesio Semi-Auto Wiring</h2>
          </div>
          <button onClick={onClose} className="hover:bg-white/20 p-1 rounded-full"><X size={20} /></button>
        </div>

        <div className="p-8 flex flex-col gap-8">
          <div className="flex gap-4">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl h-fit"><MousePointer2 size={24} /></div>
            <div>
              <h3 className="font-bold text-zinc-800">1. Connect Pins</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">Drag between pins to create initial routes. The engine will find a valid path automatically.</p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="p-2 bg-purple-50 text-purple-600 rounded-xl h-fit"><Sparkles size={24} /></div>
            <div>
              <h3 className="font-bold text-zinc-800">2. Beautify All</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">Press the top button to optimize lane spacing, avoid body hugging, and plan elegant jumps.</p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="p-2 bg-orange-50 text-orange-600 rounded-xl h-fit"><Move size={24} /></div>
            <div>
              <h3 className="font-bold text-zinc-800">3. Manually Correct</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">Select a wire to see **Branch Handles**. Drag the junction dots to shift paths or click a jump to flip it.</p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="p-2 bg-green-50 text-green-600 rounded-xl h-fit"><Lock size={24} /></div>
            <div>
              <h3 className="font-bold text-zinc-800">4. Lock & Continue</h3>
              <p className="text-sm text-zinc-500 leading-relaxed">Lock routes you are happy with. They won't move even if you move nearby components later.</p>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="w-full bg-zinc-900 text-white font-bold py-4 rounded-2xl hover:bg-zinc-800 transition shadow-xl"
          >
            Got it, let's build!
          </button>
        </div>
      </div>
    </div>
  );
}
