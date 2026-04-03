import React, { useState } from 'react';
import { ChevronDown, ChevronRight, PlusCircle } from 'lucide-react';
import * as Icons from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import AddComponentModal from './AddComponentModal';
import SchematicIcon from './SchematicIcon';

export default function Sidebar() {
  const { categories, removeComponentFromCategory } = useLibrary();
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});
  const [isModalOpen, setIsModalOpen] = useState(false);

  const toggleCategory = (id: string) => {
    setOpenCategories(prev => {
      const isOpen = prev[id] !== undefined ? prev[id] : true;
      return { ...prev, [id]: !isOpen };
    });
  };

  const onDragStart = (event: React.DragEvent<HTMLDivElement>, typeObj: any) => {
    const isCustom = typeObj.type.startsWith('custom-');
    event.dataTransfer.setData('application/reactflow', isCustom ? 'generic' : typeObj.type);
    event.dataTransfer.setData('application/component-data', JSON.stringify(typeObj));
    event.dataTransfer.effectAllowed = 'move';
  };

  const renderIcon = (iconName: string, size: number = 18, colorCls: string = 'text-zinc-500') => {
    const IconCmp = (Icons as any)[iconName] || Icons.Box;
    return <IconCmp size={size} className={colorCls} />;
  };

  return (
    <aside className="w-64 bg-white border-r border-zinc-200 shadow-sm z-10 flex flex-col h-full shrink-0 relative">
      <div className="p-4 border-b border-zinc-100 bg-zinc-50/50 flex justify-between items-center">
        <h2 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Components Library</h2>
      </div>
      
      <div className="flex-1 overflow-y-auto pb-24">
        {categories.map((category) => {
          const isOpen = openCategories[category.id] !== undefined ? openCategories[category.id] : true;
          return (
            <div key={category.id} className="border-b border-zinc-100 last:border-0">
              <button 
                onClick={() => toggleCategory(category.id)}
                className="w-full flex items-center justify-between p-3 bg-zinc-50 hover:bg-zinc-100 transition-colors text-left outline-none focus:ring-2 focus:ring-inset focus:ring-cyan-500/30"
              >
                <div className="flex items-center gap-2.5">
                  {renderIcon(category.iconName, 16, "text-cyan-600")}
                  <span className="text-sm font-bold text-zinc-700">{category.label}</span>
                </div>
                {isOpen ? (
                  <ChevronDown size={16} className="text-zinc-400" />
                ) : (
                  <ChevronRight size={16} className="text-zinc-400" />
                )}
              </button>
              
              {isOpen && (
                <div className="p-3 space-y-2 bg-white">
                  {category.items.map((comp) => (
                    <div
                      key={comp.type}
                      className="group flex items-center justify-between p-2 border border-zinc-200 rounded-lg cursor-grab hover:bg-cyan-50 hover:border-cyan-300 hover:shadow-md transition-all bg-white shadow-sm"
                      onDragStart={(e) => onDragStart(e, comp)}
                      draggable
                    >
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className={`p-1.5 bg-zinc-50 rounded-md border border-zinc-100 ${comp.color === 'text-zinc-700' ? 'text-zinc-800' : comp.color}`}>
                          {category.id === 'core' ? (
                            <SchematicIcon type={comp.type} size={18} />
                          ) : (
                            renderIcon(comp.iconName, 18)
                          )}
                        </div>
                        <span className="text-xs font-semibold text-zinc-800 truncate">{comp.label}</span>
                      </div>
                      
                      {/* Delete button for user-created content (User Lib or custom categories) */}
                      {(category.id === 'user' || (category.id !== 'mcu' && category.id !== 'core')) && (
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`'${comp.label}' 부품을 라이브러리에서 삭제하시겠습니까?`)) {
                              removeComponentFromCategory(category.id, comp.type);
                            }
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-all"
                          title="Delete from library"
                        >
                          {renderIcon('Trash2', 14, "text-current")}
                        </button>
                      )}
                    </div>
                  ))}
                  {category.items.length === 0 && (
                    <div className="text-xs text-zinc-400 italic text-center py-2 font-medium">Empty Category</div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-white via-white to-transparent pt-12">
        <button 
          onClick={() => setIsModalOpen(true)}
          className="w-full py-2.5 px-4 bg-zinc-800 hover:bg-zinc-900 border border-transparent rounded-lg text-sm font-semibold text-white transition-all shadow-md flex items-center justify-center gap-2"
        >
          <PlusCircle size={18} />
          Add Custom Part
        </button>
      </div>

      {isModalOpen && <AddComponentModal onClose={() => setIsModalOpen(false)} />}
    </aside>
  );
}
