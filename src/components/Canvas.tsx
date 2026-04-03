import React, { useCallback, useRef, useEffect } from 'react';
import {
  ReactFlow,
  Controls,
  useNodesState,
  useEdgesState,
  addEdge,
  useReactFlow,
  SelectionMode,
  Background,
  BackgroundVariant,
  ConnectionMode
} from '@xyflow/react';
import type { Connection, Node, Edge } from '@xyflow/react';
import Esp32Node from '../nodes/Esp32Node';
import Esp32S3Node from '../nodes/Esp32S3Node';
import GenericNode from '../nodes/GenericNode';
import SymbolNode from '../nodes/SymbolNode';
import JumpEdge from '../edges/JumpEdge';
import WaypointNode from '../nodes/WaypointNode';
import { RoutingProvider } from '../context/RoutingContext';
import { useHistory } from '../context/HistoryContext';
import TruthOverlay from './TruthOverlay';
import BeautifyToolbar from './BeautifyToolbar';
import SelectionInspector from './SelectionInspector';

export const EdgeContext = React.createContext<React.MutableRefObject<Record<string, any>> | null>(null);

// Register custom node types
const nodeTypes = {
  esp32: Esp32Node,
  esp32s3: Esp32S3Node,
  generic: GenericNode,
  resistor: SymbolNode,
  capacitor: SymbolNode,
  inductor: SymbolNode,
  led: SymbolNode,
  vcc: SymbolNode,
  gnd: SymbolNode,
  l298n: GenericNode,
  a4988: GenericNode,
  servo: GenericNode,
  n20_motor: GenericNode,
  tb6612: GenericNode,
  lm2596: GenericNode,
  vl53l5cx: GenericNode,
  esp32s3cam: GenericNode,
  mpu9250: GenericNode,
  rgb_led: SymbolNode,
  waypoint: WaypointNode,
};

const edgeTypes = {
  jump: JumpEdge,
};

interface Props {
  onSelectionChange: (nodeId: string | null, edgeId: string | null) => void;
  showGrid: boolean;
}

let idCounter = 1;

const syncIdCounter = (nodes: Node[]) => {
  let max = 0;
  nodes.forEach(n => {
    const matches = n.id.match(/\d+/g);
    if (matches) {
      matches.forEach(m => {
        const val = parseInt(m);
        if (val > max) max = val;
      });
    }
  });
  idCounter = max + 1;
};

const getId = () => `comp_${idCounter++}`;

export default function Canvas({ onSelectionChange, showGrid }: Props) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const edgeRegistry = useRef<Record<string, any>>({});
  const { screenToFlowPosition, getEdges, toObject } = useReactFlow();
  const [selectedEdgeId, setSelectedEdgeId] = React.useState<string | null>(null);
  const { pushState, undo, redo } = useHistory();

  const initialNodes = (() => {
    const saved = localStorage.getItem('SCHESIO_CANVAS_NODES');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        syncIdCounter(parsed);
        return parsed as Node[];
      } catch (e) { console.error("Restore nodes failed", e); }
    }
    return [] as Node[];
  })();

  const initialEdges = (() => {
    const saved = localStorage.getItem('SCHESIO_CANVAS_EDGES');
    if (saved) {
      try {
        return JSON.parse(saved) as Edge[];
      } catch (e) { console.error("Restore edges failed", e); }
    }
    return [] as Edge[];
  })();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialEdges);

  // Keyboard shortcut handler
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;

        const selectedNodes = nodes.filter(n => n.selected);
        const selectedEdges = edges.filter(e => e.selected);

        if (selectedEdges.length > 0) {
          const edgeId = selectedEdges[0].id;
          const allEdges = getEdges();
          const connectedEdges = new Set<string>();
          const queue = [edgeId];
          
          while (queue.length > 0) {
            const currId = queue.pop()!;
            if (connectedEdges.has(currId)) continue;
            connectedEdges.add(currId);
            const currEdge = allEdges.find(e => e.id === currId);
            if (!currEdge) continue;
            for (const e of allEdges) {
              if (connectedEdges.has(e.id)) continue;
              const shareSrc = e.source === currEdge.source && e.sourceHandle === currEdge.sourceHandle;
              const shareTgt = e.target === currEdge.target && e.targetHandle === currEdge.targetHandle;
              const cross1 = e.source === currEdge.target && e.sourceHandle === currEdge.targetHandle;
              const cross2 = e.target === currEdge.source && e.targetHandle === currEdge.sourceHandle;
              const isSrcWp = currEdge.source.includes('waypoint');
              const isTgtWp = currEdge.target.includes('waypoint');
              const shareWp = (isSrcWp && (e.source === currEdge.source || e.target === currEdge.source)) ||
                              (isTgtWp && (e.source === currEdge.target || e.target === currEdge.target));
              const rootA = currEdge.data?.rootEdgeId || currEdge.id;
              const rootB = e.data?.rootEdgeId || e.id;
              if (shareSrc || shareTgt || cross1 || cross2 || shareWp || rootA === rootB) queue.push(e.id);
            }
          }
          pushState(nodes, edges);
          setEdges(eds => eds.filter(e => !connectedEdges.has(e.id)));
        } else if (selectedNodes.length > 0) {
          pushState(nodes, edges);
          setNodes(nds => nds.filter(n => !n.selected));
        }
      }

      if (event.ctrlKey || event.metaKey) {
        if (event.key === 'z') {
          event.preventDefault();
          const prevState = undo();
          if (prevState) {
            setNodes(prevState.nodes);
            setEdges(prevState.edges);
          }
        } else if (event.key === 'y' || (event.shiftKey && event.key === 'Z')) {
          event.preventDefault();
          const nextState = redo();
          if (nextState) {
            setNodes(nextState.nodes);
            setEdges(nextState.edges);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nodes, edges, setNodes, setEdges, undo, redo, pushState, getEdges]);

  // Capture history snapshot on changes
  const lastStateRef = useRef(JSON.stringify({ nodes, edges }));
  useEffect(() => {
    const currentState = JSON.stringify({ nodes, edges });
    if (currentState !== lastStateRef.current) {
        const timer = setTimeout(() => {
            pushState(nodes, edges);
            lastStateRef.current = currentState;
        }, 500);
        return () => clearTimeout(timer);
    }
  }, [nodes, edges, pushState]);

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('SCHESIO_CANVAS_NODES', JSON.stringify(nodes));
    localStorage.setItem('SCHESIO_CANVAS_EDGES', JSON.stringify(edges));
  }, [nodes, edges]);

  const onConnect = useCallback(
    (params: Connection) => {
        pushState(nodes, edges);
        setEdges((eds) => addEdge(params, eds));
    },
    [setEdges, nodes, edges, pushState],
  );

  const isValidConnection = useCallback(() => true, []);

  const onEdgeDoubleClick = useCallback((event: React.MouseEvent, edge: Edge) => {
    event.stopPropagation();
    pushState(nodes, edges);
    const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    const waypointId = `waypoint-${getId()}`;
    const newWaypointNode: Node = {
      id: waypointId,
      type: 'waypoint',
      position: { x: position.x, y: position.y },
      selected: true,
      data: { label: 'waypoint' }
    };
    const rootId = edge.data?.rootEdgeId || edge.id;
    const edge1: Edge = {
      id: `${edge.id}-split1-${getId()}`,
      source: edge.source, sourceHandle: edge.sourceHandle,
      target: waypointId, targetHandle: 'w-t',
      type: 'jump', data: { ...edge.data, rootEdgeId: rootId }
    };
    const edge2: Edge = {
      id: `${edge.id}-split2-${getId()}`,
      source: waypointId, sourceHandle: 'w-s',
      target: edge.target, targetHandle: edge.targetHandle,
      type: 'jump', data: { ...edge.data, rootEdgeId: rootId }
    };
    setNodes(nds => nds.concat(newWaypointNode));
    setEdges(eds => eds.filter(e => e.id !== edge.id).concat(edge1, edge2));
  }, [screenToFlowPosition, setNodes, setEdges, getId, nodes, edges, pushState]);

  const onNodeDoubleClick = useCallback((_: React.MouseEvent, node: Node) => {
    if (node.type === 'waypoint') {
      pushState(nodes, edges);
      const inEdge = edges.find(e => e.target === node.id);
      const outEdge = edges.find(e => e.source === node.id);
      if (inEdge && outEdge) {
        const mergedEdge: Edge = {
          id: (inEdge.data?.rootEdgeId as string) || `merged-${getId()}`,
          source: inEdge.source, sourceHandle: inEdge.sourceHandle,
          target: outEdge.target, targetHandle: outEdge.targetHandle,
          type: 'jump', data: { ...inEdge.data, rootEdgeId: inEdge.data?.rootEdgeId || inEdge.id }
        };
        setEdges(eds => eds.filter(e => e.id !== inEdge.id && e.id !== outEdge.id).concat(mergedEdge));
      }
      setNodes(nds => nds.filter(n => n.id !== node.id));
    }
  }, [edges, setEdges, setNodes, getId, nodes, pushState]);

  const onDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/reactflow');
      if (!type) return;
      pushState(nodes, edges);
      const compDataRaw = event.dataTransfer.getData('application/component-data');
      let customConfig = compDataRaw ? JSON.parse(compDataRaw) : null;
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      const finalType = nodeTypes[type as keyof typeof nodeTypes] ? type : 'default';

      // FORCE PIN UPDATE for mpu9250 to bypass stale local storage library data
      if (type === 'mpu9250') {
        customConfig = {
          ...customConfig,
          pinsLeft: ['VCC', 'GND', 'SCL', 'SDA', 'EDA', 'ECL', 'ADO', 'INT', 'NCS', 'FSYNC'],
          pinsRight: [], pinsTop: [], pinsBottom: []
        };
      }

      const newNode: Node = {
        id: getId(),
        type: finalType,
        position,
        data: { label: customConfig ? customConfig.label : `${type.toUpperCase()} Component`, customConfig },
      };
      setNodes((nds: Node[]) => nds.concat(newNode));
    },
    [screenToFlowPosition, setNodes, nodes, edges, pushState],
  );

  const handleSelectionChange = useCallback(({ nodes, edges }: { nodes: Node[], edges: Edge[] }) => {
    const eId = edges.length === 1 ? edges[0].id : null;
    setSelectedEdgeId(eId);
    onSelectionChange(nodes.length === 1 ? nodes[0].id : null, eId);
  }, [onSelectionChange]);

  return (
    <div className="w-full h-full relative" ref={reactFlowWrapper}>
      <EdgeContext.Provider value={edgeRegistry}>
        <RoutingProvider>
          <ReactFlow
            nodes={nodes} edges={edges}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
            onConnect={onConnect} isValidConnection={isValidConnection}
            onDrop={onDrop} onDragOver={onDragOver}
            onEdgeDoubleClick={onEdgeDoubleClick} onNodeDoubleClick={onNodeDoubleClick}
            nodeTypes={nodeTypes} edgeTypes={edgeTypes}
            onSelectionChange={handleSelectionChange}
            connectionMode={ConnectionMode.Loose}
            defaultEdgeOptions={{ type: 'jump', animated: false, style: { strokeWidth: 2, stroke: '#3b82f6' } }}
            fitView fitViewOptions={{ padding: 0.2 }}
            selectionMode={SelectionMode.Partial}
            className="react-flow-visio-theme bg-slate-50"
          >
            {showGrid && <Background variant={BackgroundVariant.Dots} gap={24} size={1.5} color="#475569" style={{ opacity: 0.2 }} />}
            <Controls className="bg-white border border-zinc-200 shadow-md rounded-lg p-1 fill-zinc-600" showInteractive={false} />
            <TruthOverlay />
          </ReactFlow>
          <BeautifyToolbar />
          <SelectionInspector selectedEdgeId={selectedEdgeId} />
        </RoutingProvider>
      </EdgeContext.Provider>
    </div>
  );
}
