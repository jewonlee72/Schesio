import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import RotateControl from '../components/RotateControl';

const PIN_SPACING = 16;
const PADDING_V = 32;
const PADDING_H = 24;

export default function GenericNode({ id, data, selected }: NodeProps) {
  const { 
    color = 'text-green-600', 
    imageUrl, 
    pinsLeft = [], 
    pinsRight = [], 
    pinsTop = [], 
    pinsBottom = [] 
  } = (data.customConfig as any) || {};

  const imageScale = data.imageScale !== undefined ? data.imageScale : 100;
  const imageOffsetY = data.imageOffsetY !== undefined ? data.imageOffsetY : 0;
  
  const imgFilter = (data as any).imageFilter || (data as any).customConfig?.imageFilter || 'none';
  const imgFlip = (data as any).imageFlip || (data as any).customConfig?.imageFlip || 'none';

  const maxVerticalPins = Math.max(pinsLeft.length, pinsRight.length);
  const maxHorizontalPins = Math.max(pinsTop.length, pinsBottom.length);
  
  const minHeight = PADDING_V * 2 + Math.max(maxVerticalPins - 1, 0) * PIN_SPACING;
  const minWidth = Math.max(
    PADDING_H * 2 + Math.max(maxHorizontalPins - 1, 0) * PIN_SPACING,
    140 // Give enough space for the title
  );

  // Improved color mapping to allow bright backgrounds for motor drivers
  let bgClass = 'bg-slate-900';
  let labelTextColor = color;
  let handleBgClass = 'bg-green-400';

  if (color.includes('text-red-700') || color.includes('text-red-600')) {
    bgClass = 'bg-red-600';
    labelTextColor = 'text-white';
    handleBgClass = 'bg-red-400';
  } else if (color.includes('text-')) {
    bgClass = color.replace('text-', 'bg-').replace('600', '900');
    handleBgClass = color.replace('text-', 'bg-').replace('600', '400');
  }

  const renderVerticalPins = (pins: string[], position: Position, xOffset: number) => {
    if (!pins) return null;
    return pins.map((pin, i) => (
      <React.Fragment key={`${position}-${pin}-${i}`}>
        <div 
          className={`absolute text-[8px] text-slate-400 font-mono ${position === Position.Left ? 'left-1.5' : 'right-1.5 text-right'}`}
          style={{ top: PADDING_V + i * PIN_SPACING - 5 }}
        >
          {pin}
        </div>
        <Handle
          type="source"
          position={position}
          id={`p-${position}-${pin.toLowerCase().replace(/\+/g, 'plus').replace(/-/g, 'minus').replace(/\W/g, '_')}-${i}`}
          style={{ top: PADDING_V + i * PIN_SPACING, [position === Position.Left ? 'left' : 'right']: xOffset }}
          className={`w-3 h-3 rounded-sm ${handleBgClass} border-slate-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
        />
      </React.Fragment>
    ));
  };

  const renderHorizontalPins = (pins: string[], position: Position, yOffset: number) => {
    if (!pins) return null;
    return pins.map((pin, i) => (
      <React.Fragment key={`${position}-${pin}-${i}`}>
        <div 
          className={`absolute text-[8px] text-slate-400 font-mono text-center overflow-visible w-16 leading-tight`}
          style={{ 
            left: PADDING_H + i * PIN_SPACING - 32, 
            [position === Position.Top ? 'top' : 'bottom']: 2,
          }}
        >
          {pin}
        </div>
        <Handle
          type="source"
          position={position}
          id={`p-${position}-${pin.toLowerCase().replace(/\+/g, 'plus').replace(/-/g, 'minus').replace(/\W/g, '_')}-${i}`}
          style={{ left: PADDING_H + i * PIN_SPACING, [position === Position.Top ? 'top' : 'bottom']: yOffset }}
          className={`w-3 h-3 rounded-sm ${handleBgClass} border-slate-900 !border-2 ${selected ? '!bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]' : 'hover:scale-125 transition-transform'}`}
        />
      </React.Fragment>
    ));
  };

  return (
    <div 
      className={`${bgClass} text-gray-100 rounded-lg shadow-xl outline outline-2 outline-offset-2 transition-transform relative flex flex-col items-center justify-center ${
        selected ? `outline-${color.split('-')[1]}-400 ring-4 ring-${color.split('-')[1]}-400/20` : 'outline-slate-900/50 hover:outline-slate-700'
      }`}
      style={{ 
        minWidth: minWidth, 
        minHeight: Math.max(minHeight, 80),
        transform: `rotate(${data.rotation || 0}deg)`
      }}
    >
      {selected && <RotateControl nodeId={id} />}
      <div className="absolute inset-0 rounded-lg z-0 pointer-events-none">
        {imageUrl ? (
          <div className="w-full h-full flex items-center justify-center transition-transform" style={{ transform: `translateY(${imageOffsetY}px)` }}>
            <img 
              src={imageUrl} 
              alt={(data.label as string) || "Component"} 
              style={{ 
                width: `${imageScale}%`,
                filter: imgFilter === 'invert' ? 'invert(100%) hue-rotate(180deg)' : 'none',
                transform: (imgFlip as string) === 'horizontal' ? 'scaleX(-1)' : (imgFlip as string) === 'vertical' ? 'scaleY(-1)' : 'none'
              }} 
              className="object-contain opacity-90 drop-shadow-md" 
            />
          </div>
        ) : (
          <div className="w-full h-full flex flex-col pt-12 items-center">
            <div className={`w-10 h-10 ${bgClass} brightness-75 border border-white/20 rounded flex items-center justify-center opacity-90 shadow-inner`}>
               <span className="text-[10px] text-white/50 font-mono block">IC</span>
            </div>
          </div>
        )}
      </div>

      <div className="absolute top-1.5 w-full text-center px-2 z-10 pointer-events-none">
        <div 
          className={`inline-block text-[11px] font-bold tracking-wider px-2 py-0.5 rounded-sm bg-black/10 ${labelTextColor}`}
          style={{ textShadow: '0px 1px 3px rgba(0,0,0,0.9)' }}
        >
          {data.label as string}
        </div>
      </div>

      {renderVerticalPins(pinsLeft, Position.Left, -6)}
      {renderVerticalPins(pinsRight, Position.Right, -6)}
      {renderHorizontalPins(pinsTop, Position.Top, -6)}
      {renderHorizontalPins(pinsBottom, Position.Bottom, -6)}
    </div>
  );
}
