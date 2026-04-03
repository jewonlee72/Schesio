import { useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { Save, FolderOpen, Download, Sparkles, FilePlus, Undo2, Redo2 } from 'lucide-react';
import SaveAsModal from './SaveAsModal';
import { useHistory } from '../context/HistoryContext';

export default function MenuBar() {
  const { toObject, setNodes, setEdges, fitView } = useReactFlow();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const { undo, redo, canUndo, canRedo } = useHistory();

  const onUndo = () => {
    const prevState = undo();
    if (prevState) {
      setNodes(prevState.nodes);
      setEdges(prevState.edges);
    }
  };

  const onRedo = () => {
    const nextState = redo();
    if (nextState) {
      setNodes(nextState.nodes);
      setEdges(nextState.edges);
    }
  };

  const onNewProject = () => {
    if (window.confirm('새 프로젝트를 만드시겠습니까? 현재 작업 중인 내용이 모두 사라집니다.')) {
      localStorage.removeItem('SCHESIO_CANVAS_NODES');
      localStorage.removeItem('SCHESIO_CANVAS_EDGES');
      setNodes([]);
      setEdges([]);
    }
  };

  const onSave = (filename: string) => {
    const flow = toObject();
    const blob = new Blob([JSON.stringify(flow, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onLoad = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const flow = JSON.parse(e.target?.result as string);
          if (flow && flow.nodes && flow.edges) {
            setNodes(flow.nodes || []);
            setEdges(flow.edges || []);
          }
        } catch (err) {
          alert('Error parsing diagram JSON file!');
        }
      };
      reader.readAsText(file);
    }
  };

  const onPrint = () => {
    fitView({ padding: 0.1 });
    // Small timeout to allow React Flow to finish positioning
    setTimeout(() => {
      window.print();
    }, 200);
  };

  const onCleanup = () => {
    setEdges((eds) => 
      eds.map((e, index) => ({ 
        ...e, 
        data: { 
          ...e.data, 
          // Staggered ID update to encourage sequential routing visibility
          rootEdgeId: `clean-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 5)}`
        } 
      }))
    );
  };

  return (
    <div className="flex items-center gap-2 border-l border-zinc-200 pl-6 ml-6 h-full text-zinc-600">
      <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={onLoad} />
      
      <button onClick={onNewProject} className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors" title="Start New Workspace">
        <FilePlus size={16} className="text-rose-600" /> New
      </button>

      <div className="w-px h-4 bg-zinc-200 mx-1" />

      <div className="flex items-center gap-1 mr-2">
        <button 
          onClick={onUndo} 
          disabled={!canUndo}
          className={`p-1.5 rounded-md transition-colors ${canUndo ? 'hover:bg-zinc-100 text-zinc-700' : 'text-zinc-300 cursor-not-allowed'}`}
          title="Undo (Ctrl+Z)"
        >
          <Undo2 size={18} />
        </button>
        <button 
          onClick={onRedo} 
          disabled={!canRedo}
          className={`p-1.5 rounded-md transition-colors ${canRedo ? 'hover:bg-zinc-100 text-zinc-700' : 'text-zinc-300 cursor-not-allowed'}`}
          title="Redo (Ctrl+Y)"
        >
          <Redo2 size={18} />
        </button>
      </div>

      <div className="w-px h-4 bg-zinc-200 mx-1" />

      <button onClick={() => setIsSaveModalOpen(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold hover:text-cyan-700 hover:bg-cyan-50 rounded-md transition-colors" title="Save Workspace">
        <Save size={16} className="text-cyan-600" /> Save JSON
      </button>

      <SaveAsModal 
        isOpen={isSaveModalOpen} 
        onClose={() => setIsSaveModalOpen(false)} 
        onConfirm={onSave}
      />
      
      <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold hover:text-cyan-700 hover:bg-cyan-50 rounded-md transition-colors" title="Load Workspace">
        <FolderOpen size={16} className="text-cyan-600" /> Load JSON
      </button>

      <div className="w-px h-4 bg-zinc-200 mx-2" />

      <button onClick={onPrint} className="flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-semibold hover:text-cyan-700 hover:bg-cyan-50 rounded-md transition-colors" title="Export PDF (Print Viewport)">
        <Download size={16} className="text-cyan-600" /> Export PDF (Print)
      </button>

      <button onClick={onCleanup} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 text-white rounded-lg text-[13px] font-bold hover:bg-zinc-900 transition-all shadow-sm" title="Clean up all wires (Optimize Bends)">
        <Sparkles size={16} className="text-amber-400" /> Clean Up Wires
      </button>
    </div>
  );
}
