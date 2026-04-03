import { Handle, Position, type NodeProps } from '@xyflow/react';
import RotateControl from '../components/RotateControl';

export default function SymbolNode({ id, type, data, selected }: NodeProps) {
  const colorClass = selected ? 'stroke-cyan-500 fill-cyan-500 drop-shadow-md' : 'stroke-zinc-800 fill-transparent hover:stroke-zinc-600';
  const textColor = selected ? 'text-cyan-600 font-bold' : 'text-zinc-500';
  
  const getSymbol = () => {
    switch (type) {
      case 'resistor':
        return (
          <svg width="60" height="20" viewBox="0 0 60 20" className={colorClass.replace('fill-cyan-500', 'fill-transparent')} strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter">
            <path d="M0,10 L10,10 L15,2 L25,18 L35,2 L45,18 L50,10 L60,10" fill="none" />
          </svg>
        );
      case 'capacitor':
        return (
          <svg width="40" height="40" viewBox="0 0 40 40" className={colorClass.replace('fill-cyan-500', 'fill-transparent')} strokeWidth="2" strokeLinecap="square">
            <path d="M0,20 L15,20 M25,20 L40,20 M15,5 L15,35 M25,5 L25,35" fill="none" />
          </svg>
        );
      case 'inductor':
        return (
          <svg width="60" height="20" viewBox="0 0 60 20" className={colorClass.replace('fill-cyan-500', 'fill-transparent')} strokeWidth="2" strokeLinecap="round" fill="none">
            <path d="M0,10 L10,10 C10,0 20,0 20,10 C20,0 30,0 30,10 C30,0 40,0 40,10 C40,0 50,0 50,10 L60,10" />
          </svg>
        );
      case 'led':
        return (
          <svg width="40" height="40" viewBox="0 0 40 40" className={colorClass} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M0,20 L15,20 M25,20 L40,20 M15,10 L15,30 M15,10 L25,20 L15,30 Z M25,10 L25,30" fill="none"/>
            <path d="M30,12 L35,7 M32,6 L36,6 L35,10 M25,5 L30,0 M27,-1 L31,-1 L30,3" stroke="orange" fill="none" />
          </svg>
        );
      case 'gnd':
        return (
          <svg width="20" height="30" viewBox="0 0 20 30" className={colorClass} strokeWidth="2" strokeLinecap="round">
            <path d="M10,0 L10,15 M0,15 L20,15 M4,20 L16,20 M8,25 L12,25" fill="none" />
          </svg>
        );
      case 'vcc':
        return (
          <svg width="20" height="30" viewBox="0 0 20 30" className={colorClass} strokeWidth="2" strokeLinecap="round">
            <path d="M10,10 L10,30 M10,10 L5,15 M10,10 L15,15 M10,0 A4 4 0 1 1 9.9,0" fill="none" />
          </svg>
        );
      case 'switch':
        return (
          <svg width="60" height="20" viewBox="0 0 60 20" className={colorClass.replace('fill-cyan-500', 'fill-transparent')} strokeWidth="2" strokeLinecap="round">
            <path d="M0,10 L20,10 M20,10 L45,2 M45,10 L60,10" fill="none" />
            <circle cx="20" cy="10" r="1.5" fill="currentColor" />
            <circle cx="45" cy="10" r="1.5" fill="none" stroke="currentColor" />
          </svg>
        );
      case 'switch_led':
        return (
          <svg width="60" height="40" viewBox="0 0 60 40" className={colorClass.replace('fill-cyan-500', 'fill-transparent')} strokeWidth="2" strokeLinecap="round">
            <path d="M0,15 L20,15 M20,15 L45,5 M45,15 L60,15" fill="none" />
            <circle cx="20" cy="15" r="1.5" fill="currentColor" />
            <circle cx="45" cy="15" r="1.5" fill="none" stroke="currentColor" />
            {/* LED Indicator */}
            <circle cx="30" cy="28" r="4" className="stroke-amber-400 fill-amber-400/20" strokeWidth="1" />
            <path d="M30,32 L30,40" strokeWidth="1.5" opacity="0.5" />
          </svg>
        );
      case 'rgb_led':
        return (
          <svg width="60" height="60" viewBox="0 0 60 60" className={colorClass.replace('fill-cyan-500', 'fill-transparent')} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {/* 3 LED symbols in a row/stack */}
            {/* R */}
            <path d="M0,15 L20,15 M20,10 L20,20 M20,10 L28,15 L20,20 Z M28,10 L28,20" stroke="red" fill="none" strokeWidth="1.5" />
            {/* G */}
            <path d="M0,30 L20,30 M20,25 L20,35 M20,25 L28,30 L20,35 Z M28,25 L28,35" stroke="green" fill="none" strokeWidth="1.5" />
            {/* B */}
            <path d="M0,45 L20,45 M20,40 L20,50 M20,40 L28,45 L20,50 Z M28,40 L28,50" stroke="blue" fill="none" strokeWidth="1.5" />
            
            {/* Common Line */}
            <path d="M28,15 L45,15 L45,45 M28,30 L45,30 M28,45 L45,45 M45,30 L60,30" fill="none" stroke="currentColor" opacity="0.8" />
          </svg>
        );
      default:
        return <div className="text-xs font-bold">{type}</div>;
    }
  };

  const getHandles = () => {
    switch (type) {
      case 'resistor':
      case 'inductor':
      case 'capacitor':
      case 'led':
      case 'switch':
        return (
          <>
            <Handle 
              type="source" 
              position={Position.Left} 
              id={`p-l-${type}`} 
              style={{ left: -3 }} 
              className={`w-3 h-3 rounded-sm bg-zinc-400 border-zinc-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
            />
            <Handle 
              type="source" 
              position={Position.Right} 
              id={`p-r-${type}`} 
              style={{ right: -3 }} 
              className={`w-3 h-3 rounded-sm bg-zinc-400 border-zinc-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
            />
          </>
        );
      case 'switch_led':
        return (
          <>
            <Handle 
              type="source" 
              position={Position.Left} 
              id={`p-l-${type}`} 
              style={{ left: -3, top: 15 }} 
              className={`w-3 h-3 rounded-sm bg-zinc-400 border-zinc-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
            />
            <Handle 
              type="source" 
              position={Position.Right} 
              id={`p-r-${type}`} 
              style={{ right: -3, top: 15 }} 
              className={`w-3 h-3 rounded-sm bg-zinc-400 border-zinc-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
            />
            <Handle 
              type="source" 
              position={Position.Bottom} 
              id={`p-b-${type}`} 
              style={{ bottom: -3 }} 
              className={`w-3 h-3 rounded-sm bg-amber-400 border-zinc-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
            />
          </>
        );
      case 'gnd':
        return (
          <Handle 
            type="source" 
            position={Position.Top} 
            id={`p-t-${type}`} 
            style={{ top: -3 }} 
            className={`w-3 h-3 rounded-sm bg-zinc-400 border-zinc-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
          />
        );
      case 'vcc':
        return (
          <Handle 
            type="source" 
            position={Position.Bottom} 
            id={`p-b-${type}`} 
            style={{ bottom: -3 }} 
            className={`w-3 h-3 rounded-sm bg-red-400 border-zinc-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
          />
        );
      case 'rgb_led':
        return (
          <>
            <Handle type="source" position={Position.Left} id={`p-l-r-${type}`} style={{ left: -3, top: 15 }} className="w-3 h-3 rounded-sm bg-red-500 border-zinc-900 !border-2 hover:scale-125 transition-transform" />
            <Handle type="source" position={Position.Left} id={`p-l-g-${type}`} style={{ left: -3, top: 30 }} className="w-3 h-3 rounded-sm bg-green-500 border-zinc-900 !border-2 hover:scale-125 transition-transform" />
            <Handle type="source" position={Position.Left} id={`p-l-b-${type}`} style={{ left: -3, top: 45 }} className="w-3 h-3 rounded-sm bg-blue-500 border-zinc-900 !border-2 hover:scale-125 transition-transform" />
            <Handle type="source" position={Position.Right} id={`p-r-com-${type}`} style={{ right: -3, top: 30 }} className="w-3 h-3 rounded-sm bg-zinc-400 border-zinc-900 !border-2 hover:scale-125 transition-transform" />
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div 
      className={`p-0 flex flex-col items-center justify-center bg-transparent relative transition-transform ${selected ? 'ring-2 ring-cyan-200/50 rounded-md bg-white/50 backdrop-blur-sm' : ''}`}
      style={{ transform: `rotate(${data.rotation || 0}deg)` }}
    >
      {selected && <RotateControl nodeId={id} />}
      {getSymbol()}
      <div className={`absolute -bottom-5 text-[9px] font-mono whitespace-nowrap transition-opacity ${textColor}`}>
        {data.label as string}
      </div>
      {getHandles()}
    </div>
  );
}
