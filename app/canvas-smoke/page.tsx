"use client";

import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useState } from "react";

const nodes: Node[] = [
  { id: "a", position: { x: 0, y: 0 }, data: { label: "Lead coletado" } },
  { id: "b", position: { x: 220, y: 90 }, data: { label: "1a mensagem enviada" } },
];

const edges: Edge[] = [{ id: "a-b", source: "a", target: "b", label: "enviou" }];

export default function CanvasSmoke() {
  // O React Flow depende de hooks e do viewport real: o ambiente SSR do RSC
  // carrega outra instancia do React e o dispatcher de hooks fica nulo.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return (
    <div style={{ width: "100vw", height: "100vh" }} data-testid="canvas-smoke">
      <ReactFlow nodes={nodes} edges={edges} fitView>
        <Background />
        <Controls />
      </ReactFlow>
    </div>
  );
}
