import { useState, useEffect } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import Sidebar from './components/Sidebar';
import Canvas from './components/Canvas';
import PropertiesPanel from './components/PropertiesPanel';
import MenuBar from './components/MenuBar';
import { LibraryProvider } from './context/LibraryContext';
import { RoutingProvider } from './context/RoutingContext';
import { HistoryProvider } from './context/HistoryContext';
import RegressionView from './components/RegressionView';

export default function App() {
  const [isRegression, setIsRegression] = useState(window.location.hash === '#/regression');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);

  useEffect(() => {
    const handler = () => setIsRegression(window.location.hash === '#/regression');
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  return (
    <LibraryProvider>
      <HistoryProvider>
        <ReactFlowProvider>
          <RoutingProvider>
            {isRegression ? (
              <RegressionView />
            ) : (
              <div className="flex h-screen w-screen overflow-hidden bg-gray-50 flex-col">
                <header className="h-14 bg-white border-b border-gray-200 flex items-center px-6 shrink-0 shadow-sm z-10">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center shadow-inner">
                      <span className="text-white font-bold text-lg">S</span>
                    </div>
                    <h1 className="text-xl font-semibold text-gray-800 tracking-tight">Schesio</h1>
                  </div>
                  <MenuBar />
                </header>
                
                <div className="flex flex-1 overflow-hidden">
                  <Sidebar />
                  <main className="flex-1 relative h-full">
                    <Canvas 
                      onSelectionChange={(nId: string | null, eId: string | null) => { 
                        setSelectedNodeId(nId); 
                        setSelectedEdgeId(eId); 
                      }} 
                      showGrid={showGrid} 
                    />
                  </main>
                  <PropertiesPanel 
                    selectedNodeId={selectedNodeId} 
                    selectedEdgeId={selectedEdgeId}
                    showGrid={showGrid} 
                    setShowGrid={setShowGrid} 
                  />
                </div>
              </div>
            )}
          </RoutingProvider>
        </ReactFlowProvider>
      </HistoryProvider>
    </LibraryProvider>
  );
}
