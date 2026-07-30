"use client";

import { useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
  type OnConnect,
  type Viewport,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { Board, Connection, Group } from "../../types";
import GroupNode, { type GroupNodeData } from "./GroupNode";
import ConnectionEdge, { type ConnectionEdgeData } from "./ConnectionEdge";
import GroupSidePanel from "./GroupSidePanel";

const nodeTypes = { groupNode: GroupNode };
const edgeTypes = { connectionEdge: ConnectionEdge };

function cryptoId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10);
}

function cascadePosition(index: number) {
  return { x: (index % 4) * 300, y: Math.floor(index / 4) * 280 };
}

type CanvasViewProps = {
  board: Board;
  editable: boolean;
  onUpdateBoard: (board: Board) => void;
  onUpdateGroup: (groupId: string, patch: Partial<Pick<Group, "name" | "color" | "position" | "scripts">>) => void;
  onAddGroup: () => void;
  onSelectItem: (itemId: string) => void;
  onMoveItem: (itemId: string, targetBoardId: string, targetGroupId: string) => void;
  selectedRowIds: string[];
  onToggleRowSelection: (itemId: string) => void;
  onClearRowSelection: () => void;
  onBulkMoveRows: (targetBoardId: string, targetGroupId: string) => void;
};

export default function CanvasView(props: CanvasViewProps) {
  return (
    <ReactFlowProvider>
      <CanvasViewInner {...props} />
    </ReactFlowProvider>
  );
}

function CanvasViewInner({
  board,
  editable,
  onUpdateBoard,
  onUpdateGroup,
  onAddGroup,
  onSelectItem,
  onMoveItem,
  selectedRowIds,
  onToggleRowSelection,
  onClearRowSelection,
  onBulkMoveRows,
}: CanvasViewProps) {
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  // Posicao final de cada grupo vive em board.groups[].position; o drag em si
  // e' animado pelo React Flow internamente ate onNodeDragStop persistir.
  const nodes: Node[] = board.groups.map((group, index) => ({
    id: group.id,
    type: "groupNode",
    position: group.position ?? cascadePosition(index),
    dragHandle: ".canvas-group-node-header",
    data: {
      group,
      board,
      editable,
      selectedRowIds,
      onSelectItem,
      onToggleRowSelection,
      onBulkMoveRows,
      onMoveItem,
      onUpdateGroupName: (groupId: string, name: string) => onUpdateGroup(groupId, { name }),
      onOpenSettings: (groupId: string) => setEditingGroupId(groupId),
    } satisfies GroupNodeData,
  }));

  function onNodeDragStop(_event: unknown, node: Node) {
    onUpdateGroup(node.id, { position: node.position });
  }

  function updateConnection(connectionId: string, patch: Partial<Pick<Connection, "label">>) {
    onUpdateBoard({
      ...board,
      connections: (board.connections ?? []).map((connection) =>
        connection.id === connectionId ? { ...connection, ...patch } : connection,
      ),
    });
  }

  function deleteConnection(connectionId: string) {
    onUpdateBoard({
      ...board,
      connections: (board.connections ?? []).filter((connection) => connection.id !== connectionId),
    });
  }

  const onConnect: OnConnect = (connection) => {
    if (!editable || !connection.source || !connection.target) return;
    const next: Connection = {
      id: cryptoId(),
      sourceGroupId: connection.source,
      targetGroupId: connection.target,
      sourceHandle: connection.sourceHandle ?? undefined,
    };
    onUpdateBoard({ ...board, connections: [...(board.connections ?? []), next] });
  };

  const edges: Edge[] = (board.connections ?? []).map((connection) => ({
    id: connection.id,
    source: connection.sourceGroupId,
    target: connection.targetGroupId,
    sourceHandle: connection.sourceHandle,
    type: "connectionEdge",
    data: {
      label: connection.label,
      editable,
      onUpdateLabel: (connectionId: string, label: string) => updateConnection(connectionId, { label }),
      onDelete: deleteConnection,
    } satisfies ConnectionEdgeData,
  }));

  function onMoveEnd(_event: unknown, viewport: Viewport) {
    onUpdateBoard({ ...board, canvasViewport: viewport });
  }

  const editingGroup = editingGroupId ? board.groups.find((group) => group.id === editingGroupId) ?? null : null;

  return (
    <div className="canvas-view" style={{ width: "100%", height: "calc(100vh - 220px)", minHeight: 480 }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeDragStop={onNodeDragStop}
        onConnect={onConnect}
        onMoveEnd={onMoveEnd}
        onPaneClick={() => onClearRowSelection()}
        defaultViewport={board.canvasViewport ?? { x: 0, y: 0, zoom: 1 }}
        nodesDraggable={editable}
        nodesConnectable={editable}
        elementsSelectable={editable}
        fitView
      >
        <Background variant="dots" gap={16} />
        <Controls showInteractive={false} />
        <MiniMap pannable zoomable />
      </ReactFlow>

      {editable && (
        <button type="button" className="canvas-add-group" onClick={onAddGroup}>
          + Nova fase
        </button>
      )}

      {editingGroup && (
        <GroupSidePanel
          group={editingGroup}
          editable={editable}
          onUpdateGroup={onUpdateGroup}
          onClose={() => setEditingGroupId(null)}
        />
      )}
    </div>
  );
}
