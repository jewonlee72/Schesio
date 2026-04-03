import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import type { Node, Edge } from '@xyflow/react';

interface HistoryState {
  nodes: Node[];
  edges: Edge[];
}

interface HistoryContextType {
  pushState: (nodes: Node[], edges: Edge[]) => void;
  undo: () => { nodes: Node[]; edges: Edge[] } | null;
  redo: () => { nodes: Node[]; edges: Edge[] } | null;
  canUndo: boolean;
  canRedo: boolean;
}

const HistoryContext = createContext<HistoryContextType | null>(null);

export const useHistory = () => {
  const ctx = useContext(HistoryContext);
  if (!ctx) throw new Error("useHistory must be used within HistoryProvider");
  return ctx;
};

export function HistoryProvider({ children }: { children: React.ReactNode }) {
  const [past, setPast] = useState<HistoryState[]>([]);
  const [future, setFuture] = useState<HistoryState[]>([]);
  const currentRef = useRef<HistoryState | null>(null);

  const pushState = useCallback((nodes: Node[], edges: Edge[]) => {
    if (currentRef.current) {
      // Check if state actually changed to avoid redundant snapshots
      const sameNodes = JSON.stringify(currentRef.current.nodes) === JSON.stringify(nodes);
      const sameEdges = JSON.stringify(currentRef.current.edges) === JSON.stringify(edges);
      if (sameNodes && sameEdges) return;

      setPast(prev => [...prev, currentRef.current!].slice(-50)); // Limit history to 50 steps
      setFuture([]);
    }
    currentRef.current = { nodes, edges };
  }, []);

  const undo = useCallback(() => {
    if (past.length === 0 || !currentRef.current) return null;

    const previous = past[past.length - 1];
    const newPast = past.slice(0, past.length - 1);

    setFuture(prev => [currentRef.current!, ...prev]);
    setPast(newPast);
    currentRef.current = previous;

    return previous;
  }, [past]);

  const redo = useCallback(() => {
    if (future.length === 0 || !currentRef.current) return null;

    const next = future[0];
    const newFuture = future.slice(1);

    setPast(prev => [...prev, currentRef.current!]);
    setFuture(newFuture);
    currentRef.current = next;

    return next;
  }, [future]);

  return (
    <HistoryContext.Provider value={{ 
      pushState, undo, redo, 
      canUndo: past.length > 0, 
      canRedo: future.length > 0 
    }}>
      {children}
    </HistoryContext.Provider>
  );
}
