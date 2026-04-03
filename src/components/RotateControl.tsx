import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useReactFlow } from '@xyflow/react';
import { RotateCw } from 'lucide-react';

// interface RotateControlProps removed as it is now inline-typed


export default function RotateControl({ nodeId }: { nodeId: string }) {
  const { setNodes, getNode } = useReactFlow();
  const [isDragging, setIsDragging] = useState(false);
  const nodeCenter = useRef({ x: 0, y: 0 });

  const onMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    const node = getNode(nodeId);
    if (!node) return;

    setIsDragging(true);
    
    // Get node element to find its center
    const nodeElement = document.querySelector(`[data-id="${nodeId}"]`);
    if (nodeElement) {
      const rect = nodeElement.getBoundingClientRect();
      nodeCenter.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      };
    }
  };

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;

    // Vector from center to mouse
    const dx = e.clientX - nodeCenter.current.x;
    const dy = e.clientY - nodeCenter.current.y;
    
    // Calculate angle: 0deg is Top.
    let angleRad = Math.atan2(dy, dx) + Math.PI / 2;
    let angleDeg = (angleRad * 180) / Math.PI;

    // Normalize to 0-360
    angleDeg = (angleDeg + 360) % 360;

    // Snap to 15 degrees if shift is held
    if (e.shiftKey) {
      angleDeg = Math.round(angleDeg / 15) * 15;
    } else {
      angleDeg = Math.round(angleDeg); 
    }

    setNodes((nds) =>
      nds.map((n) => {
        if (n.id === nodeId) {
          return {
            ...n,
            data: { ...n.data, rotation: angleDeg }
          };
        }
        return n;
      })
    );
  }, [isDragging, nodeId, setNodes]);

  const onMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    } else {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging, onMouseMove, onMouseUp]);

  return (
    <div 
      className="absolute -top-10 left-1/2 -translate-x-1/2 flex flex-col items-center cursor-alias z-50 nodrag nopan"
      onMouseDown={onMouseDown}
    >
      <div className="w-0.5 h-6 bg-cyan-500/50" />
      <div className="w-6 h-6 bg-white border-2 border-cyan-500 rounded-full flex items-center justify-center shadow-lg hover:bg-cyan-50 transition-colors">
        <RotateCw size={12} className="text-cyan-600" />
      </div>
    </div>
  );
}
