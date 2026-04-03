import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import RotateControl from '../components/RotateControl';

// ESP32 has 38 pins. We will place 19 on the left, 19 on the right.
const PINS_PER_SIDE = 19;
const PIN_SPACING = 16;
const PADDING_TOP = 40;
const NODE_HEIGHT = PADDING_TOP + PINS_PER_SIDE * PIN_SPACING + 10;

// Excerpt of ESP32 WROOM pinout for realism
const ESP32_PINS_LEFT = ['3V3','EN','VP','VN','34','35','32','33','25','26','27','14','12','13','GND','VIN','NC','NC','NC'];
const ESP32_PINS_RIGHT = ['GND','D23','D22','TX0','RX0','D21','D19','D18','D5','TX2','RX2','D4','D2','D15','GND','3V3','NC','NC','NC'];

export default function Esp32Node({ id, data, selected }: NodeProps) {
  return (
    <div 
      className={`bg-zinc-800 text-gray-100 rounded-lg shadow-xl outline outline-2 outline-offset-2 transition-transform relative flex flex-col items-center ${
        selected ? 'outline-amber-400 ring-4 ring-amber-400/20' : 'outline-zinc-900/50 hover:outline-zinc-700'
      }`}
      style={{ 
        width: 140, 
        height: NODE_HEIGHT,
        transform: `rotate(${data.rotation || 0}deg)`
      }}
    >
      {selected && <RotateControl nodeId={id} />}
      {/* Node Header */}
      <div className="mt-2 text-center w-full">
        <div className="text-xs font-bold tracking-wider text-zinc-300">ESP32-WROOM</div>
        <div className="text-[10px] text-zinc-500 truncate px-2">{data.label as string}</div>
      </div>

      {/* ESP32 Chip graphic */}
      <div className="flex-1 w-full flex items-center justify-center p-4 z-10 pointer-events-none">
        <div className="w-16 h-16 bg-zinc-900 border border-zinc-700 rounded flex items-center justify-center opacity-80">
          <div className="w-6 h-6 rounded-full bg-zinc-800 border border-zinc-700/50 shadow-inner"></div>
        </div>
      </div>

      {/* Left handles */}
      {Array.from({ length: PINS_PER_SIDE }).map((_, i) => (
        <React.Fragment key={`left-pin-${i}`}>
          <div 
            className="absolute left-1 text-[8px] text-zinc-400 font-mono"
            style={{ top: PADDING_TOP + i * PIN_SPACING - 5 }}
          >
            {ESP32_PINS_LEFT[i]}
          </div>
          <Handle
            type="source"
            position={Position.Left}
            id={`pin-l-${ESP32_PINS_LEFT[i]}-${i}`}
            style={{ top: PADDING_TOP + i * PIN_SPACING, left: -6 }}
            className={`w-3 h-3 rounded-sm bg-yellow-500 border-zinc-900 !border-2 ${selected ? '!bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]' : 'hover:!bg-amber-300 hover:scale-125 transition-transform'}`}
          />
        </React.Fragment>
      ))}

      {/* Right handles */}
      {Array.from({ length: PINS_PER_SIDE }).map((_, i) => (
        <React.Fragment key={`right-pin-${i}`}>
          <div 
            className="absolute right-1 text-[8px] text-zinc-400 font-mono text-right"
            style={{ top: PADDING_TOP + i * PIN_SPACING - 5 }}
          >
            {ESP32_PINS_RIGHT[i]}
          </div>
          <Handle
            type="source"
            position={Position.Right}
            id={`pin-r-${ESP32_PINS_RIGHT[i]}-${i}`}
            style={{ top: PADDING_TOP + i * PIN_SPACING, right: -6 }}
            className={`w-3 h-3 rounded-sm bg-yellow-500 border-zinc-900 !border-2 ${selected ? '!bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]' : 'hover:!bg-amber-300 hover:scale-125 transition-transform'}`}
          />
        </React.Fragment>
      ))}
    </div>
  );
}
