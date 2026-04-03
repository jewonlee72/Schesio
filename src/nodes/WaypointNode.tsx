import { Handle, Position } from '@xyflow/react';

export default function WaypointNode({ selected }: any) {
  return (
    <div 
      className={`w-3 h-3 rounded-full transition-all relative cursor-move 
        ${selected ? 'bg-cyan-400 border-2 border-white shadow-lg scale-125 ring-2 ring-cyan-300 z-50 opacity-100' 
                   : 'bg-blue-500 border-2 border-blue-700 opacity-0 hover:opacity-100'}
      `}
      // The div is intentionally styled as a tiny handle dot itself!
    >
      <Handle type="target" position={Position.Top} id="w-t" style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 2, height: 2, border: 'none', background: 'transparent', pointerEvents: 'none' }} />
      <Handle type="source" position={Position.Top} id="w-s" style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 2, height: 2, border: 'none', background: 'transparent', pointerEvents: 'none' }} />
    </div>
  );
}
