"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

function CanvasViewInner(props: CanvasViewProps) {
  const { board, editable, selectedRowIds } = props;

  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Posicao ao vivo durante o arrasto. Sem isto o no so se move quando o board
  // e' atualizado no fim do gesto, dando a impressao de "teleporte".
  const [dragPositions, setDragPositions] = useState<Record<string, CanvasPosition>>({});

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const { screenToFlowPosition } = useReactFlow();

  // As props vem de um componente que re-renderiza a cada poll de colaboracao,
  // entao suas identidades mudam o tempo todo. Guardamos a versao mais recente
  // aqui para expor callbacks estaveis: assim `nodes`/`edges` so sao recriados
  // quando os dados realmente mudam, e o React Flow para de remontar os nos
  // (o que derrubava o foco dos inputs e cortava o arrasto no meio).
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const notes = useMemo(() => board.notes ?? [], [board.notes]);
  const connections = useMemo(() => board.connections ?? [], [board.connections]);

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

  const updateNotes = useCallback((nextNotes: CanvasNote[]) => {
    const current = latest.current;
    current.onUpdateBoard({ ...current.board, notes: nextNotes });
  }, []);

  const addNoteAt = useCallback(
    (position: CanvasPosition) => {
      updateNotes([...(latest.current.board.notes ?? []), { id: cryptoId(), text: "Novo texto", position }]);
    },
    [updateNotes],
  );

  const updateNoteText = useCallback(
    (noteId: string, text: string) => {
      updateNotes((latest.current.board.notes ?? []).map((note) => (note.id === noteId ? { ...note, text } : note)));
    },
    [updateNotes],
  );

  const deleteNote = useCallback(
    (noteId: string) => {
      updateNotes((latest.current.board.notes ?? []).filter((note) => note.id !== noteId));
    },
    [updateNotes],
  );

  // Callbacks estaveis repassados ao `data` dos nos.
  const stableSelectItem = useCallback((itemId: string) => latest.current.onSelectItem(itemId), []);
  const stableToggleRow = useCallback((itemId: string) => latest.current.onToggleRowSelection(itemId), []);
  const stableBulkMove = useCallback(
    (boardId: string, groupId: string) => latest.current.onBulkMoveRows(boardId, groupId),
    [],
  );
  const stableMoveItem = useCallback(
    (itemId: string, boardId: string, groupId: string) => latest.current.onMoveItem(itemId, boardId, groupId),
    [],
  );
  const stableRenameGroup = useCallback((groupId: string, name: string) => latest.current.onUpdateGroup(groupId, { name }), []);
  const stableAddLinked = useCallback((groupId: string) => latest.current.onAddLinkedGroup(groupId), []);
  const stableOpenSettings = useCallback((groupId: string) => setEditingGroupId(groupId), []);
  const stableUpdateEdgeLabel = useCallback((connectionId: string, label: string) => {
    const current = latest.current;
    current.onUpdateBoard({
      ...current.board,
      connections: (current.board.connections ?? []).map((connection) =>
        connection.id === connectionId ? { ...connection, label } : connection,
      ),
    });
  }, []);
  const stableDeleteEdge = useCallback((connectionId: string) => {
    const current = latest.current;
    current.onUpdateBoard({
      ...current.board,
      connections: (current.board.connections ?? []).filter((connection) => connection.id !== connectionId),
    });
  }, []);

  const nodes = useMemo<Node[]>(() => {
    const groupNodes = board.groups.map((group, index) => ({
      id: group.id,
      type: "groupNode",
      position: dragPositions[group.id] ?? group.position ?? cascadePosition(index),
      dragHandle: ".canvas-group-node-header",
      data: {
        group,
        board,
        editable,
        selectedRowIds,
        onSelectItem: stableSelectItem,
        onToggleRowSelection: stableToggleRow,
        onBulkMoveRows: stableBulkMove,
        onMoveItem: stableMoveItem,
        onUpdateGroupName: stableRenameGroup,
        onOpenSettings: stableOpenSettings,
        onAddLinkedGroup: stableAddLinked,
      } satisfies GroupNodeData,
    }));
    const noteNodes = notes.map((note) => ({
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
    return [...groupNodes, ...noteNodes];
  }, [
    board,
    notes,
    editable,
    selectedRowIds,
    dragPositions,
    stableSelectItem,
    stableToggleRow,
    stableBulkMove,
    stableMoveItem,
    stableRenameGroup,
    stableOpenSettings,
    stableAddLinked,
    updateNoteText,
    deleteNote,
  ]);

  const edges = useMemo<Edge[]>(
    () =>
      connections.map((connection) => ({
        id: connection.id,
        source: connection.sourceGroupId,
        target: connection.targetGroupId,
        sourceHandle: connection.sourceHandle,
        type: "connectionEdge",
        data: {
          label: connection.label,
          editable,
          onUpdateLabel: stableUpdateEdgeLabel,
          onDelete: stableDeleteEdge,
        } satisfies ConnectionEdgeData,
      })),
    [connections, editable, stableUpdateEdgeLabel, stableDeleteEdge],
  );

  const onNodesChange = useCallback((changes: NodeChange[]) => {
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
  }, []);

  const onNodeDragStop = useCallback((_event: unknown, node: Node) => {
    const current = latest.current;
    if (node.type === "noteNode") {
      current.onUpdateBoard({
        ...current.board,
        notes: (current.board.notes ?? []).map((note) => (note.id === node.id ? { ...note, position: node.position } : note)),
      });
    } else {
      current.onUpdateGroup(node.id, { position: node.position });
    }
    // O board ja recebeu a posicao final; limpar o override evita divergir do
    // estado persistido. Os dois setState caem no mesmo commit do React.
    setDragPositions((positions) => {
      const next = { ...positions };
      delete next[node.id];
      return next;
    });
  }, []);

  const onConnect = useCallback<OnConnect>((connection) => {
    const current = latest.current;
    if (!current.editable || !connection.source || !connection.target) return;
    const next: Connection = {
      id: cryptoId(),
      sourceGroupId: connection.source,
      targetGroupId: connection.target,
      sourceHandle: connection.sourceHandle ?? undefined,
    };
    current.onUpdateBoard({ ...current.board, connections: [...(current.board.connections ?? []), next] });
  }, []);

  const onMoveEnd = useCallback((_event: unknown, viewport: Viewport) => {
    const current = latest.current;
    current.onUpdateBoard({ ...current.board, canvasViewport: viewport });
  }, []);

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
          props.onClearRowSelection();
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
        <MiniMap
          pannable
          zoomable
          nodeColor={(node) => (node.type === "noteNode" ? "#8c7bff" : (node.data as { group?: Group }).group?.color ?? "#4f8cff")}
        />
      </ReactFlow>

      <div className="canvas-toolbar">
        {editable && (
          <button type="button" onClick={() => props.onAddGroupAt(screenToFlowPosition({ x: 240, y: 220 }))}>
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
              <button type="button" onClick={() => { props.onAddLinkedGroup(contextMenu.groupId); closeMenu(); }}>Adicionar fase ligada</button>
              <button type="button" onClick={() => { props.onDuplicateGroup(contextMenu.groupId); closeMenu(); }}>Duplicar fase</button>
              <button
                type="button"
                className="danger"
                disabled={board.groups.length === 1}
                onClick={() => { props.onDeleteGroup(contextMenu.groupId); closeMenu(); }}
              >
                Excluir fase
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => { props.onAddGroupAt(contextMenu.flowPosition); closeMenu(); }}>Adicionar fase aqui</button>
              <button type="button" onClick={() => { addNoteAt(contextMenu.flowPosition); closeMenu(); }}>Adicionar texto aqui</button>
            </>
          )}
        </div>
      )}

      {editingGroup && (
        <GroupSidePanel
          group={editingGroup}
          editable={editable}
          onUpdateGroup={props.onUpdateGroup}
          onClose={() => setEditingGroupId(null)}
        />
      )}
    </div>
  );
}
