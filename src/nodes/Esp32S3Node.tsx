import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import RotateControl from '../components/RotateControl';

const PINS_PER_SIDE = 22;
const PIN_SPACING = 16;
const PADDING_TOP = 40;
const NODE_HEIGHT = PADDING_TOP + PINS_PER_SIDE * PIN_SPACING + 10;

// DevKitC-1 correct 44 pin map for ESP32-S3
const PINS_LEFT = ['3V3','3V3','RST','4','5','6','7','15','16','17','18','8','3','46','9','10','11','12','13','14','5V0','GND'];
const PINS_RIGHT = ['GND','TX','RX','1','2','42','41','40','39','38','37','36','35','0','45','48','47','21','20','19','GND','GND'];

export default function Esp32S3Node({ id, data, selected }: NodeProps) {
  return (
    <div 
      className={`bg-blue-950 text-gray-100 rounded-lg shadow-xl outline outline-2 outline-offset-2 transition-transform relative flex flex-col items-center ${
        selected ? 'outline-cyan-400 ring-4 ring-cyan-400/20' : 'outline-slate-900/50 hover:outline-slate-700'
      }`}
      style={{ 
        width: 156, 
        height: NODE_HEIGHT,
        transform: `rotate(${data.rotation || 0}deg)`
      }}
    >
      {selected && <RotateControl nodeId={id} />}
      {/* Node Header */}
      <div className="mt-2 text-center w-full">
        <div className="text-[11px] font-bold tracking-wider text-cyan-300">ESP32-S3-WROOM-1</div>
        <div className="text-[9px] text-cyan-500/70 truncate px-2">{data.label as string}</div>
      </div>

      {/* ESP32 S3 Chip graphic */}
      <div className="flex-1 w-full flex items-center justify-center p-4 z-10 pointer-events-none">
        <div className="w-16 h-16 bg-slate-900 border border-slate-700/80 rounded flex items-center justify-center opacity-90 shadow-inner">
          <div className="w-5 h-5 rounded-full bg-slate-800 border border-slate-700/50 shadow-inner"></div>
        </div>
      </div>

      {/* Left handles */}
      {Array.from({ length: PINS_PER_SIDE }).map((_, i) => (
        <React.Fragment key={`left-pin-${i}`}>
          <div 
            className="absolute left-1.5 text-[8px] text-slate-400 font-mono"
            style={{ top: PADDING_TOP + i * PIN_SPACING - 5 }}
          >
            {PINS_LEFT[i]}
          </div>
          <Handle
            type="target"
            position={Position.Left}
            id={`pin-l-${PINS_LEFT[i]}-${i}`}
            style={{ top: PADDING_TOP + i * PIN_SPACING, left: -6 }}
            className={`w-3 h-3 rounded-sm bg-cyan-400 border-slate-900 !border-2 ${selected ? '!bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.8)]' : 'hover:!bg-cyan-200 hover:scale-125 transition-transform'}`}
          />
        </React.Fragment>
      ))}

      {/* Right handles */}
      {Array.from({ length: PINS_PER_SIDE }).map((_, i) => (
        <React.Fragment key={`right-pin-${i}`}>
          <div 
            className="absolute right-1.5 text-[8px] text-slate-400 font-mono text-right"
            style={{ top: PADDING_TOP + i * PIN_SPACING - 5 }}
          >
            {PINS_RIGHT[i]}
          </div>
          <Handle
            type="source"
            position={Position.Right}
            id={`pin-r-${PINS_RIGHT[i]}-${i}`}
            style={{ top: PADDING_TOP + i * PIN_SPACING, right: -6 }}
            className={`w-3 h-3 rounded-sm bg-cyan-400 border-slate-900 !border-2 ${selected ? '!bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.8)]' : 'hover:!bg-cyan-200 hover:scale-125 transition-transform'}`}
          />
        </React.Fragment>
      ))}
    </div>
  );
}
