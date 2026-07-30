"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeChange,
  type OnConnect,
  type Viewport,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { Board, CanvasNote, CanvasPosition, Connection, Group } from "../../types";
import GroupNode, { type GroupNodeData } from "./GroupNode";
import NoteNode, { type NoteNodeData } from "./NoteNode";
import ConnectionEdge, { type ConnectionEdgeData } from "./ConnectionEdge";
import GroupSidePanel from "./GroupSidePanel";

const nodeTypes = { groupNode: GroupNode, noteNode: NoteNode };
const edgeTypes = { connectionEdge: ConnectionEdge };

// Botoes do mouse que arrastam o canvas: meio e direito. O esquerdo fica livre
// para interagir com os nos, conforme pedido.
const PAN_BUTTONS = [1, 2];
const DRAG_TOLERANCE_PX = 4;

function cryptoId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10);
}

function cascadePosition(index: number) {
  return { x: (index % 4) * 320, y: Math.floor(index / 4) * 300 };
}

type ContextMenuState =
  | { kind: "group"; x: number; y: number; groupId: string }
  | { kind: "pane"; x: number; y: number; flowPosition: CanvasPosition };

type CanvasViewProps = {
  board: Board;
  editable: boolean;
  onUpdateBoard: (board: Board) => void;
  onUpdateGroup: (groupId: string, patch: Partial<Pick<Group, "name" | "color" | "position" | "scripts">>) => void;
  onAddGroupAt: (position: CanvasPosition) => void;
  onDuplicateGroup: (groupId: string) => void;
  onDeleteGroup: (groupId: string) => void;
  onAddLinkedGroup: (sourceGroupId: string) => void;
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
  onAddGroupAt,
  onDuplicateGroup,
  onDeleteGroup,
  onAddLinkedGroup,
  onSelectItem,
  onMoveItem,
  selectedRowIds,
  onToggleRowSelection,
  onClearRowSelection,
  onBulkMoveRows,
}: CanvasViewProps) {
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Posicao ao vivo durante o arrasto. Sem isto o no so se move quando o board
  // e' atualizado no fim do gesto, dando a impressao de "teleporte".
  const [dragPositions, setDragPositions] = useState<Record<string, CanvasPosition>>({});

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const { screenToFlowPosition } = useReactFlow();

  const notes = board.notes ?? [];
  const connections = board.connections ?? [];

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(document.fullscreenElement === wrapperRef.current);
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const closeMenu = useCallback(() => setContextMenu(null), []);

  useEffect(() => {
    if (!contextMenu) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeMenu();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [contextMenu, closeMenu]);

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    } else {
      wrapperRef.current?.requestFullscreen().catch(() => undefined);
    }
  }

  function updateNotes(nextNotes: CanvasNote[]) {
    onUpdateBoard({ ...board, notes: nextNotes });
  }

  function addNoteAt(position: CanvasPosition) {
    updateNotes([...notes, { id: cryptoId(), text: "Novo texto", position }]);
  }

  function updateNoteText(noteId: string, text: string) {
    updateNotes(notes.map((note) => (note.id === noteId ? { ...note, text } : note)));
  }

  function deleteNote(noteId: string) {
    updateNotes(notes.filter((note) => note.id !== noteId));
  }

  const groupNodes: Node[] = board.groups.map((group, index) => ({
    id: group.id,
    type: "groupNode",
    position: dragPositions[group.id] ?? group.position ?? cascadePosition(index),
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
      onAddLinkedGroup,
    } satisfies GroupNodeData,
  }));

  const noteNodes: Node[] = notes.map((note) => ({
    id: note.id,
    type: "noteNode",
    position: dragPositions[note.id] ?? note.position,
    data: {
      note,
      editable,
      onUpdateText: updateNoteText,
      onDelete: deleteNote,
    } satisfies NoteNodeData,
  }));

  const nodes = [...groupNodes, ...noteNodes];

  function onNodesChange(changes: NodeChange[]) {
    const moves = changes.filter(
      (change): change is NodeChange & { id: string; position: CanvasPosition } =>
        change.type === "position" && "position" in change && Boolean(change.position),
    );
    if (!moves.length) return;
    setDragPositions((current) => {
      const next = { ...current };
      moves.forEach((move) => {
        next[move.id] = move.position;
      });
      return next;
    });
  }

  function onNodeDragStop(_event: unknown, node: Node) {
    if (node.type === "noteNode") {
      updateNotes(notes.map((note) => (note.id === node.id ? { ...note, position: node.position } : note)));
    } else {
      onUpdateGroup(node.id, { position: node.position });
    }
    // O board ja recebeu a posicao final; limpar o override evita divergir do
    // estado persistido. Os dois setState caem no mesmo commit do React.
    setDragPositions((current) => {
      const next = { ...current };
      delete next[node.id];
      return next;
    });
  }

  function updateConnection(connectionId: string, patch: Partial<Pick<Connection, "label">>) {
    onUpdateBoard({
      ...board,
      connections: connections.map((connection) => (connection.id === connectionId ? { ...connection, ...patch } : connection)),
    });
  }

  function deleteConnection(connectionId: string) {
    onUpdateBoard({ ...board, connections: connections.filter((connection) => connection.id !== connectionId) });
  }

  const onConnect: OnConnect = (connection) => {
    if (!editable || !connection.source || !connection.target) return;
    const next: Connection = {
      id: cryptoId(),
      sourceGroupId: connection.source,
      targetGroupId: connection.target,
      sourceHandle: connection.sourceHandle ?? undefined,
    };
    onUpdateBoard({ ...board, connections: [...connections, next] });
  };

  const edges: Edge[] = connections.map((connection) => ({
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

  // O botao direito tanto arrasta o canvas quanto abre o menu. So tratamos como
  // menu quando o ponteiro praticamente nao andou entre o press e o release.
  function handlePointerDown(event: React.PointerEvent) {
    if (event.button === 2) pointerDownRef.current = { x: event.clientX, y: event.clientY };
  }

  function wasDragGesture(event: { clientX: number; clientY: number }) {
    const start = pointerDownRef.current;
    if (!start) return false;
    return Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_TOLERANCE_PX;
  }

  function menuCoordinates(event: { clientX: number; clientY: number }) {
    const rect = wrapperRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  }

  // O menu e' resolvido aqui no wrapper, e nao pelos callbacks do React Flow:
  // com o botao direito arrastando o canvas, o React Flow consome o evento de
  // contextmenu do pane e onPaneContextMenu nunca dispara.
  function handleContextMenu(event: React.MouseEvent) {
    event.preventDefault();
    if (!editable || wasDragGesture(event)) return;
    const target = event.target as HTMLElement;
    const { x, y } = menuCoordinates(event);
    const groupElement = target.closest<HTMLElement>("[data-canvas-group-id]");
    if (groupElement) {
      setContextMenu({ kind: "group", x, y, groupId: groupElement.dataset.canvasGroupId ?? "" });
      return;
    }
    if (target.closest(".react-flow__pane")) {
      setContextMenu({ kind: "pane", x, y, flowPosition: screenToFlowPosition({ x: event.clientX, y: event.clientY }) });
    }
  }

  const editingGroup = editingGroupId ? board.groups.find((group) => group.id === editingGroupId) ?? null : null;

  return (
    <div
      ref={wrapperRef}
      className="canvas-view"
      onPointerDown={handlePointerDown}
      onContextMenu={handleContextMenu}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={onNodeDragStop}
        onConnect={onConnect}
        onMoveEnd={onMoveEnd}
        onPaneClick={() => {
          closeMenu();
          onClearRowSelection();
        }}
        onNodeClick={closeMenu}
        defaultViewport={board.canvasViewport ?? { x: 0, y: 0, zoom: 1 }}
        fitView={!board.canvasViewport}
        nodesDraggable={editable}
        nodesConnectable={editable}
        elementsSelectable={editable}
        panOnDrag={PAN_BUTTONS}
        selectionOnDrag={false}
        panOnScroll
        zoomOnScroll={false}
        zoomOnPinch
        zoomActivationKeyCode="Control"
        proOptions={{ hideAttribution: true }}
        minZoom={0.2}
        maxZoom={2.5}
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} />
        <Controls showInteractive={false} />
        <MiniMap pannable zoomable nodeColor={(node) => (node.type === "noteNode" ? "#8c7bff" : ((node.data as { group?: Group }).group?.color ?? "#4f8cff"))} />
      </ReactFlow>

      <div className="canvas-toolbar">
        {editable && (
          <button type="button" onClick={() => onAddGroupAt(screenToFlowPosition({ x: 240, y: 220 }))}>
            + Nova fase
          </button>
        )}
        <button type="button" onClick={toggleFullscreen}>
          {isFullscreen ? "Sair da tela cheia" : "Tela cheia"}
        </button>
      </div>

      <p className="canvas-hint">Botão direito arrasta o canvas · Ctrl + rolagem dá zoom</p>

      {contextMenu && (
        <div className="canvas-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }}>
          {contextMenu.kind === "group" ? (
            <>
              <button type="button" onClick={() => { setEditingGroupId(contextMenu.groupId); closeMenu(); }}>Editar fase</button>
              <button type="button" onClick={() => { onAddLinkedGroup(contextMenu.groupId); closeMenu(); }}>Adicionar fase ligada</button>
              <button type="button" onClick={() => { onDuplicateGroup(contextMenu.groupId); closeMenu(); }}>Duplicar fase</button>
              <button
                type="button"
                className="danger"
                disabled={board.groups.length === 1}
                onClick={() => { onDeleteGroup(contextMenu.groupId); closeMenu(); }}
              >
                Excluir fase
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => { onAddGroupAt(contextMenu.flowPosition); closeMenu(); }}>Adicionar fase aqui</button>
              <button type="button" onClick={() => { addNoteAt(contextMenu.flowPosition); closeMenu(); }}>Adicionar texto aqui</button>
            </>
          )}
        </div>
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
