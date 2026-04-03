import { useState, useRef } from 'react';
import { X, UploadCloud, Loader2 } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import Tesseract from 'tesseract.js';
import { processImageForStorage } from '../utils/imageUtils';

interface Props {
  onClose: () => void;
}

export default function AddComponentModal({ onClose }: Props) {
  const { categories, addComponentToCategory, addCategory } = useLibrary();

  const [label, setLabel] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [newCategoryName, setNewCategoryName] = useState('');
  
  const [pinsLeft, setPinsLeft] = useState('');
  const [pinsRight, setPinsRight] = useState('');
  const [pinsTop, setPinsTop] = useState('');
  const [pinsBottom, setPinsBottom] = useState('');

  const [imageFilter, setImageFilter] = useState('none');
  const [imageFlip, setImageFlip] = useState('none');

  const [ocrLoading, setOcrLoading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processImage = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    
    const url = URL.createObjectURL(file);
    // setImageUrl(url); // Don't set yet, wait for persistent version
    setOcrLoading(true);
    setProgressText('Loading image...');
    
    try {
      // Create persistent version for the library (Base64)
      const persistentDataUrl = await processImageForStorage(file, 600);
      setImageUrl(persistentDataUrl);

      const img = new Image();
      img.src = url;
      await new Promise((resolve) => {
        img.onload = resolve;
      });
      
      setProgressText('Enhancing Image...');
      const canvas = document.createElement('canvas');
      
      // Tesseract struggles significantly with low-DPI text on PCBs.
      // Upscaling by 3x allows Leptonica to run adaptive thresholding properly.
      const SCALE = 3;
      canvas.width = img.width * SCALE; 
      canvas.height = img.height * SCALE;
      
      const ctx = canvas.getContext('2d')!;
      
      // Force white background behind transparent PNGs to prevent alpha black-out
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Draw image using browser's native bilinear interpolation to smooth edges
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = imgData.data;
      
      // Simple Grayscale pass to help Tesseract focus on luminance
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i+1];
        const b = pixels[i+2];
        const gray = (r * 299 + g * 587 + b * 114) / 1000;
        pixels[i] = pixels[i+1] = pixels[i+2] = gray;
      }
      
      ctx.putImageData(imgData, 0, 0);
      const processedDataUrl = canvas.toDataURL('image/png');
      
      setProgressText('Running OCR...');
      const { data } = await Tesseract.recognize(processedDataUrl, 'eng', {
        logger: (m: any) => {
          if (m.status === 'recognizing text') {
            setProgressText(`Reading... ${Math.round(m.progress * 100)}%`);
          }
        }
      });
      
      const words = (data as any).words || [];
      
      const width = img.width;
      const height = img.height;
      
      let lefts: {text: string, y: number}[] = [];
      let rights: {text: string, y: number}[] = [];
      let tops: {text: string, x: number}[] = [];
      let bottoms: {text: string, x: number}[] = [];

      for (const w of words) {
        let text = w.text.trim().replace(/[^a-zA-Z0-9_.\-]/g, '');
        if (text.length < 2 && !['0','1','2','3','4','5','6','7','8','9','A','B','C'].includes(text)) continue;

        const cx = (w.bbox.x0 + w.bbox.x1) / 2;
        const cy = (w.bbox.y0 + w.bbox.y1) / 2;

        if (cx < width * 0.35) {
          lefts.push({ text, y: cy });
        } else if (cx > width * 0.65) {
          rights.push({ text, y: cy });
        } else if (cy < height * 0.35 && cx >= width * 0.35 && cx <= width * 0.65) {
          tops.push({ text, x: cx });
        } else if (cy > height * 0.65 && cx >= width * 0.35 && cx <= width * 0.65) {
          bottoms.push({ text, x: cx });
        }
      }

      lefts.sort((a,b) => a.y - b.y);
      rights.sort((a,b) => a.y - b.y);
      tops.sort((a,b) => a.x - b.x);
      bottoms.sort((a,b) => a.x - b.x);

      setPinsLeft(lefts.map(l => l.text).join(', '));
      setPinsRight(rights.map(r => r.text).join(', '));
      setPinsTop(tops.map(t => t.text).join(', '));
      setPinsBottom(bottoms.map(b => b.text).join(', '));
      setProgressText('Done!');
      
    } catch(err) {
      console.error(err);
      setProgressText('OCR Failed');
    } finally {
      setTimeout(() => setOcrLoading(false), 1500);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) processImage(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          processImage(file); 
          break;
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let targetCatId = categoryId;
    if (categoryId === 'new' && newCategoryName.trim()) {
      targetCatId = newCategoryName.trim().toLowerCase().replace(/\s+/g, '-');
      addCategory({
        id: targetCatId,
        label: newCategoryName.trim(),
        iconName: 'LayoutGrid',
        items: []
      });
    }

    const newComponent = {
      type: `custom-${Date.now()}`,
      label: label || 'Custom Part',
      iconName: 'Cpu',
      color: 'text-emerald-600',
      imageUrl: imageUrl.trim(),
      pinsLeft: pinsLeft.split(',').map(p => p.trim()).filter(Boolean),
      pinsRight: pinsRight.split(',').map(p => p.trim()).filter(Boolean),
      pinsTop: pinsTop.split(',').map(p => p.trim()).filter(Boolean),
      pinsBottom: pinsBottom.split(',').map(p => p.trim()).filter(Boolean),
      imageFilter,
      imageFlip
    };

    addComponentToCategory(targetCatId, newComponent);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-900/60 backdrop-blur-sm p-4">
      <div 
        className="bg-white rounded-xl shadow-2xl w-[600px] max-w-full overflow-hidden flex flex-col max-h-[90vh]"
        onPaste={handlePaste}
      >
        <div className="flex items-center justify-between p-4 border-b border-zinc-100">
          <h2 className="text-lg font-bold text-zinc-800">Add Custom Component</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-zinc-100 rounded-lg transition-colors text-zinc-500">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5">
          <form id="add-comp-form" onSubmit={handleSubmit} className="space-y-6">
            
            <div 
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors relative cursor-pointer
                ${ocrLoading ? 'border-cyan-400 bg-cyan-50' : 'border-zinc-300 hover:border-cyan-400 hover:bg-zinc-50'}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              {imageUrl && !ocrLoading ? (
                <div className="flex flex-col items-center gap-4 w-full cursor-default" onClick={e => e.stopPropagation()}>
                  <div className="w-full h-36 bg-zinc-100/80 rounded-lg flex items-center justify-center p-2 relative overflow-hidden border border-zinc-200">
                    <img 
                      src={imageUrl} 
                      className="max-h-full max-w-full object-contain" 
                      style={{
                        filter: imageFilter === 'invert' ? 'invert(100%)' : 'none',
                        transform: imageFlip === 'horizontal' ? 'scaleX(-1)' : imageFlip === 'vertical' ? 'scaleY(-1)' : 'none'
                      }}
                    />
                    <button type="button" onClick={() => setImageUrl('')} className="absolute top-2 right-2 p-1.5 bg-white/90 rounded-md shadow-sm border border-red-100 hover:bg-red-50 text-red-500 transition-colors"><X size={14}/></button>
                  </div>
                  
                  <div className="w-full flex justify-between gap-6 px-2">
                    <div className="flex-1 space-y-1">
                      <label className="block text-[10px] font-bold text-zinc-500 uppercase text-left">Color Mode</label>
                      <div className="flex gap-4 text-sm font-medium text-zinc-600">
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="none" checked={imageFilter==='none'} onChange={e => setImageFilter(e.target.value)} className="accent-cyan-600" /> Normal</label>
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="invert" checked={imageFilter==='invert'} onChange={e => setImageFilter(e.target.value)} className="accent-cyan-600" /> Invert</label>
                      </div>
                    </div>
                    <div className="flex-1 space-y-1">
                      <label className="block text-[10px] font-bold text-zinc-500 uppercase text-left">Flip (Mirror)</label>
                      <div className="flex gap-4 text-sm font-medium text-zinc-600">
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="none" checked={imageFlip==='none'} onChange={e => setImageFlip(e.target.value)} className="accent-cyan-600" /> None</label>
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="horizontal" checked={imageFlip==='horizontal'} onChange={e => setImageFlip(e.target.value)} className="accent-cyan-600" /> Horz</label>
                        <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" value="vertical" checked={imageFlip==='vertical'} onChange={e => setImageFlip(e.target.value)} className="accent-cyan-600" /> Vert</label>
                      </div>
                    </div>
                  </div>
                </div>
              ) : ocrLoading ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="animate-spin text-cyan-600" size={28} />
                  <span className="text-sm font-semibold text-cyan-700">{progressText}</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <UploadCloud size={28} className="text-zinc-400" />
                  <span className="text-sm font-bold tracking-wide text-zinc-600">Drag & Drop Pinmap Image here</span>
                  <span className="text-xs text-zinc-500 font-medium">Or Paste (Ctrl+V) directly from clipboard</span>
                  <span className="text-[10px] text-zinc-400 mt-1 font-bold">Instantly reads pins using local WebAssembly AI!</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold tracking-wider text-zinc-500 uppercase mb-1.5">Component Label</label>
              <input required value={label} onChange={e => setLabel(e.target.value)} type="text" className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 outline-none transition-shadow" placeholder="e.g. SIM800L Module" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-1">
                <label className="block text-[11px] font-bold tracking-wider text-zinc-500 uppercase mb-1.5">Library Category</label>
                <select value={categoryId} onChange={e => setCategoryId(e.target.value)} className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 outline-none bg-white">
                  {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                  <option value="new">+ Create New Category</option>
                </select>
              </div>
              {categoryId === 'new' && (
                <div className="col-span-1">
                  <label className="block text-[11px] font-bold tracking-wider text-zinc-500 uppercase mb-1.5">New Category Name</label>
                  <input required value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} type="text" className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 outline-none" placeholder="Enter name..." />
                </div>
              )}
            </div>

            <div className="pt-5 border-t border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-800 mb-1">Pin Configuration</h3>
              <p className="text-[11px] text-zinc-500 mb-4 leading-relaxed font-medium">Automatically populated if you submitted an image. You can also type lists of pin names separated by commas manually!</p>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold tracking-wider text-zinc-400 uppercase mb-1">Left Pins</label>
                  <input value={pinsLeft} onChange={e => setPinsLeft(e.target.value)} type="text" className="w-full border border-zinc-200 rounded-md px-3 py-2 text-xs focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 outline-none" placeholder="e.g. 3V3, GND, RX, TX" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold tracking-wider text-zinc-400 uppercase mb-1">Right Pins</label>
                  <input value={pinsRight} onChange={e => setPinsRight(e.target.value)} type="text" className="w-full border border-zinc-200 rounded-md px-3 py-2 text-xs focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 outline-none" placeholder="e.g. GPIO1, GPIO2" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold tracking-wider text-zinc-400 uppercase mb-1">Top Pins</label>
                  <input value={pinsTop} onChange={e => setPinsTop(e.target.value)} type="text" className="w-full border border-zinc-200 rounded-md px-3 py-2 text-xs focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 outline-none" placeholder="e.g. EN, BOOT" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold tracking-wider text-zinc-400 uppercase mb-1">Bottom Pins</label>
                  <input value={pinsBottom} onChange={e => setPinsBottom(e.target.value)} type="text" className="w-full border border-zinc-200 rounded-md px-3 py-2 text-xs focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 outline-none" placeholder="" />
                </div>
              </div>
            </div>
          </form>
        </div>

        <div className="p-4 border-t border-zinc-100 bg-zinc-50 flex justify-end gap-3 shrink-0">
          <button onClick={onClose} type="button" className="px-4 py-2 text-sm font-semibold text-zinc-600 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-100 transition-colors">Cancel</button>
          <button form="add-comp-form" type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-cyan-600 rounded-lg hover:bg-cyan-700 transition-colors shadow-sm shadow-cyan-600/20">Generate Symbol Component</button>
        </div>
      </div>
    </div>
  );
}
