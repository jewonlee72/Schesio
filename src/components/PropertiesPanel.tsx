import React from 'react';
import { useReactFlow } from '@xyflow/react';
import { Settings, Upload, Image as ImageIcon } from 'lucide-react';
import { processImageForStorage } from '../utils/imageUtils';

interface Props {
  selectedNodeId: string | null;
  selectedEdgeId?: string | null;
  showGrid: boolean;
  setShowGrid: (v: boolean) => void;
}

export default function PropertiesPanel({ selectedNodeId, selectedEdgeId, showGrid, setShowGrid }: Props) {
  const { getNode, getEdge, setNodes, setEdges, getEdges } = useReactFlow();
  
  const node = selectedNodeId ? getNode(selectedNodeId) : null;
  const edge = selectedEdgeId ? getEdge(selectedEdgeId) : null;
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [localLabel, setLocalLabel] = React.useState('');
  
  const [localLeft, setLocalLeft] = React.useState('');
  const [localRight, setLocalRight] = React.useState('');
  const [localTop, setLocalTop] = React.useState('');
  const [localBottom, setLocalBottom] = React.useState('');

  React.useEffect(() => {
    setLocalLabel((node?.data?.label as string) || '');
    
    const cfg = (node?.data?.customConfig as any) || {};
    setLocalLeft((cfg.pinsLeft || []).join(', '));
    setLocalRight((cfg.pinsRight || []).join(', '));
    setLocalTop((cfg.pinsTop || []).join(', '));
    setLocalBottom((cfg.pinsBottom || []).join(', '));
  }, [node?.id, node?.type]); // Only snap to node label when switching selections

  const handleDataChange = (key: string, value: any) => {
    if (!node) return;
    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === node.id) {
          return { ...n, data: { ...n.data, [key]: value } };
        }
        return n;
      })
    );
  };

  const handlePinSideChange = (side: string, val: string) => {
    if (!node) return;
    const newConfig = { ...((node.data?.customConfig as any) || {}) };
    newConfig[side] = val.split(',').map(s => s.trim()).filter(Boolean);
    
    setNodes(nds => nds.map(n => n.id === node.id ? { ...n, data: { ...n.data, customConfig: newConfig } } : n));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !node) return;
    try {
      const dataUrl = await processImageForStorage(file, 600);
      const newConfig = { ...((node.data?.customConfig as any) || {}), imageUrl: dataUrl };
      setNodes(nds => nds.map(n => n.id === node.id ? { ...n, data: { ...n.data, customConfig: newConfig } } : n));
    } catch (err) {
      console.error(err);
      alert("이미지 처리 중 오류가 발생했습니다.");
    }
  };

  const isGeneric = node?.type === 'generic' || [
    'l298n', 'a4988', 'n20_motor', 'servo', 'tb6612', 'lm2596', 
    'vl53l5cx', 'mpu9250', 'esp32', 'esp32s3', 'esp32s3cam'
  ].includes(node?.type as string);
  const imageUrl = (node?.data?.customConfig as any)?.imageUrl;

  return (
    <aside className="w-72 bg-white border-l border-gray-200 shadow-sm z-10 flex flex-col h-full shrink-0">
      <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex items-center gap-2">
        <Settings size={16} className="text-gray-500" />
        <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Properties</h2>
      </div>
      
      <div className="p-5 flex-1 overflow-y-auto bg-gray-50/30">
        {!node && !edge ? (
          <div className="flex flex-col h-full space-y-6">
            <div className="flex flex-col items-center justify-center text-center p-6 bg-zinc-50 border border-zinc-100 rounded-xl">
              <div className="w-12 h-12 bg-white shadow-sm border border-zinc-200 rounded-full flex items-center justify-center mb-3">
                <Settings size={24} className="text-zinc-400" />
              </div>
              <h3 className="text-sm font-bold text-zinc-700 mb-1">No Component Selected</h3>
              <p className="text-xs text-zinc-500 max-w-[200px] leading-relaxed">
                Select a component from the canvas to view and edit its properties.
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-zinc-200">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Canvas Setup</h3>
              <div className="flex items-center justify-between p-3 bg-white border border-zinc-200 rounded-lg hover:border-cyan-300 transition-colors">
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-zinc-700">Show Grid</span>
                  <span className="text-[10px] text-zinc-400 font-medium">Toggle background dots</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
                  <div className="w-9 h-5 bg-zinc-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-cyan-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>
            </div>
          </div>
        ) : edge ? (
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Item Type</label>
              <div className="px-3 py-2 bg-gray-100 border border-gray-200 rounded-md text-sm text-gray-700 font-mono shadow-inner">
                Wire Connection Net
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold tracking-wider text-gray-400 uppercase mb-3">Wire Color</label>
              <div className="flex flex-wrap gap-3">
                {[
                  { name: 'Blue', val: '#3b82f6' },
                  { name: 'Red', val: '#ef4444' },
                  { name: 'Green', val: '#10b981' },
                  { name: 'Orange', val: '#f97316' },
                  { name: 'Purple', val: '#8b5cf6' },
                  { name: 'Black', val: '#1e293b' },
                  { name: 'Slate', val: '#64748b' }
                ].map(c => {
                  const currentStroke = edge.style?.stroke || '#3b82f6';
                  const isSelected = currentStroke === c.val;
                    return (
                      <button 
                        key={c.val}
                        onClick={() => {
                            const allEdges = getEdges();
                            const connectedEdges = new Set<string>();
                            const queue = [edge.id];
                            
                            // Breadth-first traversal to find all contiguous wire segments
                            while (queue.length > 0) {
                              const currId = queue.pop()!;
                              if (connectedEdges.has(currId)) continue;
                              connectedEdges.add(currId);
                              
                              const currEdge = allEdges.find(e => e.id === currId);
                              if (!currEdge) continue;
                              
                              for (const e of allEdges) {
                                if (connectedEdges.has(e.id)) continue;
                                
                                // Check if edges share a node AND handle
                                const shareSrc = e.source === currEdge.source && e.sourceHandle === currEdge.sourceHandle;
                                const shareTgt = e.target === currEdge.target && e.targetHandle === currEdge.targetHandle;
                                const cross1 = e.source === currEdge.target && e.sourceHandle === currEdge.targetHandle;
                                const cross2 = e.target === currEdge.source && e.targetHandle === currEdge.sourceHandle;
                                
                                // Check waypoint connection (either end matches any end of the other edge at a waypoint)
                                const isSrcWp = currEdge.source.includes('waypoint');
                                const isTgtWp = currEdge.target.includes('waypoint');
                                const shareWp = (isSrcWp && (e.source === currEdge.source || e.target === currEdge.source)) ||
                                                (isTgtWp && (e.source === currEdge.target || e.target === currEdge.target));
                                                
                                const rootA = currEdge.data?.rootEdgeId || currEdge.id;
                                const rootB = e.data?.rootEdgeId || e.id;
                                
                                if (shareSrc || shareTgt || cross1 || cross2 || shareWp || rootA === rootB) {
                                  queue.push(e.id);
                                }
                              }
                            }
                            
                            setEdges(eds => eds.map(e => 
                                connectedEdges.has(e.id)
                                ? { ...e, style: { ...e.style, stroke: c.val } }
                                : e
                            ));
                        }}

                      className="w-7 h-7 rounded-full shadow-sm hover:scale-110 transition-transform cursor-pointer relative"
                      style={{ backgroundColor: c.val, border: isSelected ? '2px solid #000' : '2px solid transparent' }}
                      title={c.name}
                    />
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200">
              <button 
                className="w-full py-2 px-4 bg-white border border-red-200 text-red-600 rounded-md text-sm font-medium hover:bg-red-50 hover:border-red-300 transition-colors shadow-sm"
                onClick={() => {
                  const allEdges = getEdges();
                  const connectedEdges = new Set<string>();
                  const queue = [edge.id];
                  
                  while (queue.length > 0) {
                    const currId = queue.pop()!;
                    if (connectedEdges.has(currId)) continue;
                    connectedEdges.add(currId);
                    
                    const currEdge = allEdges.find(e => e.id === currId);
                    if (!currEdge) continue;
                    
                    for (const e of allEdges) {
                      if (connectedEdges.has(e.id)) continue;
                      const sharePin1 = e.source === currEdge.source && e.sourceHandle === currEdge.sourceHandle;
                      const sharePin2 = e.target === currEdge.target && e.targetHandle === currEdge.targetHandle;
                      const sharePin3 = e.source === currEdge.target && e.sourceHandle === currEdge.targetHandle;
                      const sharePin4 = e.target === currEdge.source && e.targetHandle === currEdge.sourceHandle;
                      const isSrcWp = currEdge.source.includes('waypoint');
                      const isTgtWp = currEdge.target.includes('waypoint');
                      const shareWp = (isSrcWp && (e.source === currEdge.source || e.target === currEdge.source)) ||
                                      (isTgtWp && (e.source === currEdge.target || e.target === currEdge.target));
                      const rootA = currEdge.data?.rootEdgeId || currEdge.id;
                      const rootB = e.data?.rootEdgeId || e.id;
                      
                      if (sharePin1 || sharePin2 || sharePin3 || sharePin4 || shareWp || rootA === rootB) {
                        queue.push(e.id);
                      }
                    }
                  }
                  
                  setEdges((eds) => eds.filter((e) => !connectedEdges.has(e.id)));
                }}
              >
                Delete Wire Net
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Component Type</label>
              <div className="px-3 py-2 bg-gray-100 border border-gray-200 rounded-md text-sm text-gray-700 font-mono shadow-inner">
                {node?.type}
              </div>
            </div>
            
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Label</label>
              <input 
                type="text" 
                value={localLabel}
                onChange={(e) => {
                  setLocalLabel(e.target.value);
                  handleDataChange('label', e.target.value);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm transition-shadow"
                placeholder="Component label"
              />
            </div>

            {node && (
              <div className="space-y-4 pt-4 border-t border-gray-200">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-400 uppercase">Orientation</label>
                  <div className="flex items-center gap-2">
                    <input 
                      type="number" 
                      value={Math.round((node.data.rotation as number) || 0)} 
                      onChange={(e) => handleDataChange('rotation', parseInt(e.target.value) || 0)}
                      className="w-16 px-2 py-1 border border-gray-300 rounded text-right text-xs font-mono focus:ring-1 focus:ring-cyan-500 outline-none"
                    />
                    <span className="text-xs text-gray-500">deg</span>
                  </div>
                </div>
                <input 
                  type="range" min="0" max="360" step="1"
                  value={(node.data.rotation as number) || 0}
                  onChange={(e) => handleDataChange('rotation', parseInt(e.target.value))}
                  className="w-full accent-cyan-600 cursor-ew-resize"
                />
              </div>
            )}

            {isGeneric && (
              <div className="space-y-4 pt-4 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-gray-400 uppercase">Image Calibration</h3>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 text-[10px] font-bold text-cyan-600 hover:text-cyan-700 transition-colors uppercase"
                  >
                    <Upload size={12} />
                    {imageUrl ? 'Replace Image' : 'Add Image'}
                  </button>
                  <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
                </div>
                
                {imageUrl ? (
                  <>
                    <div className="w-full h-32 bg-zinc-100/80 rounded-lg flex items-center justify-center p-2 relative overflow-hidden border border-zinc-200">
                      <img 
                        src={imageUrl} 
                        className="max-h-full max-w-full object-contain drop-shadow-sm"
                        style={{
                          filter: (node?.data.imageFilter || (node?.data.customConfig as any)?.imageFilter) === 'invert' ? 'invert(100%) hue-rotate(180deg)' : 'none',
                          transform: (node?.data.imageFlip || (node?.data.customConfig as any)?.imageFlip) === 'horizontal' ? 'scaleX(-1)' : (node?.data.imageFlip || (node?.data.customConfig as any)?.imageFlip) === 'vertical' ? 'scaleY(-1)' : 'none'
                        }}
                      />
                    </div>

                    <div className="w-full flex justify-between gap-2 px-1 pb-2 border-b border-gray-100">
                      <div className="flex-1 space-y-2">
                        <label className="block text-[10px] font-bold tracking-wider text-gray-400 uppercase">Color Mode</label>
                        <div className="flex flex-col gap-2 text-xs font-medium text-gray-600">
                          <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="none" checked={(node?.data.imageFilter || (node?.data.customConfig as any)?.imageFilter || 'none') === 'none'} onChange={e => handleDataChange('imageFilter', e.target.value)} className="accent-cyan-600" /> Normal</label>
                          <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="invert" checked={(node?.data.imageFilter || (node?.data.customConfig as any)?.imageFilter) === 'invert'} onChange={e => handleDataChange('imageFilter', e.target.value)} className="accent-cyan-600" /> Invert</label>
                        </div>
                      </div>
                      <div className="flex-1 space-y-2">
                        <label className="block text-[10px] font-bold tracking-wider text-gray-400 uppercase">Flip (Mirror)</label>
                        <div className="flex flex-col gap-2 text-xs font-medium text-gray-600">
                          <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="none" checked={(node?.data.imageFlip || (node?.data.customConfig as any)?.imageFlip || 'none') === 'none'} onChange={e => handleDataChange('imageFlip', e.target.value)} className="accent-cyan-600" /> None</label>
                          <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="horizontal" checked={(node?.data.imageFlip || (node?.data.customConfig as any)?.imageFlip) === 'horizontal'} onChange={e => handleDataChange('imageFlip', e.target.value)} className="accent-cyan-600" /> Horz</label>
                          <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="vertical" checked={(node?.data.imageFlip || (node?.data.customConfig as any)?.imageFlip) === 'vertical'} onChange={e => handleDataChange('imageFlip', e.target.value)} className="accent-cyan-600" /> Vert</label>
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-xs font-medium text-gray-600">Image Height (Scale)</label>
                        <span className="text-xs text-gray-400 font-mono">{node?.data?.imageScale as number || 100}%</span>
                      </div>
                      <input 
                        type="range" min="20" max="400" step="5"
                        value={(node?.data?.imageScale as number) || 100}
                        onChange={(e) => handleDataChange('imageScale', parseInt(e.target.value))}
                        className="w-full accent-cyan-600 cursor-ew-resize"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-xs font-medium text-gray-600">Vertical Offset (Y)</label>
                        <span className="text-xs text-gray-400 font-mono">{node?.data?.imageOffsetY as number || 0}px</span>
                      </div>
                      <input 
                        type="range" min="-200" max="200" step="2"
                        value={(node?.data?.imageOffsetY as number) || 0}
                        onChange={(e) => handleDataChange('imageOffsetY', parseInt(e.target.value))}
                        className="w-full accent-cyan-600 cursor-ew-resize"
                      />
                    </div>
                  </>
                ) : (
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-24 border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center gap-2 text-gray-400 hover:border-cyan-300 hover:bg-cyan-50/30 transition-all cursor-pointer"
                  >
                    <ImageIcon size={24} />
                    <span className="text-[10px] font-bold uppercase">Click to add image</span>
                  </div>
                )}
              </div>
            )}

            {isGeneric && (
              <div className="space-y-3 pt-4 border-t border-gray-200">
                <h3 className="text-xs font-bold text-gray-400 uppercase">Pin Configuration</h3>
                
                <div>
                  <label className="block text-[10px] font-bold tracking-wider text-gray-500 mb-1">Left Pins</label>
                  <input type="text" value={localLeft} onChange={e => { setLocalLeft(e.target.value); handlePinSideChange('pinsLeft', e.target.value); }} className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 text-xs outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold tracking-wider text-gray-500 mb-1">Right Pins</label>
                  <input type="text" value={localRight} onChange={e => { setLocalRight(e.target.value); handlePinSideChange('pinsRight', e.target.value); }} className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 text-xs outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold tracking-wider text-gray-500 mb-1">Top</label>
                    <input type="text" value={localTop} onChange={e => { setLocalTop(e.target.value); handlePinSideChange('pinsTop', e.target.value); }} className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 text-xs outline-none" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold tracking-wider text-gray-500 mb-1">Bottom</label>
                    <input type="text" value={localBottom} onChange={e => { setLocalBottom(e.target.value); handlePinSideChange('pinsBottom', e.target.value); }} className="w-full px-2 py-1.5 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 text-xs outline-none" />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Position</label>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center justify-between bg-white px-3 py-2 rounded-md border border-gray-200 shadow-sm">
                  <span className="text-gray-400 font-mono text-xs">X</span>
                  <span className="font-medium text-gray-700">{Math.round(node?.position.x || 0)}</span>
                </div>
                <div className="flex items-center justify-between bg-white px-3 py-2 rounded-md border border-gray-200 shadow-sm">
                  <span className="text-gray-400 font-mono text-xs">Y</span>
                  <span className="font-medium text-gray-700">{Math.round(node?.position.y || 0)}</span>
                </div>
              </div>
            </div>
            
            <div className="pt-4 border-t border-gray-200">
              <button 
                className="w-full py-2 px-4 bg-white border border-red-200 text-red-600 rounded-md text-sm font-medium hover:bg-red-50 hover:border-red-300 transition-colors shadow-sm"
                onClick={() => {
                  setNodes((nds) => nds.filter((n) => n.id !== node?.id));
                }}
              >
                Delete Component
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
