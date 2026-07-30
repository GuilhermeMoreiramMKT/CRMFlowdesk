"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { Board, Group } from "../../types";

export type GroupNodeData = {
  group: Group;
  board: Board;
  editable: boolean;
  selectedRowIds: string[];
  onSelectItem: (itemId: string) => void;
  onToggleRowSelection: (itemId: string) => void;
  onBulkMoveRows: (targetBoardId: string, targetGroupId: string) => void;
  onMoveItem: (itemId: string, targetBoardId: string, targetGroupId: string) => void;
  onUpdateGroupName: (groupId: string, name: string) => void;
  onOpenSettings: (groupId: string) => void;
};

export default function GroupNode({ data }: NodeProps) {
  const {
    group,
    board,
    editable,
    selectedRowIds,
    onSelectItem,
    onToggleRowSelection,
    onBulkMoveRows,
    onMoveItem,
    onUpdateGroupName,
    onOpenSettings,
  } = data as unknown as GroupNodeData;

  const outgoing = (board.connections ?? []).filter((connection) => connection.sourceGroupId === group.id);
  const targetGroups = outgoing
    .map((connection) => board.groups.find((candidate) => candidate.id === connection.targetGroupId))
    .filter((candidate): candidate is Group => Boolean(candidate));
  const selectedInGroup = group.items.filter((item) => selectedRowIds.includes(item.id));

  return (
    <div
      className="canvas-group-node"
      style={{ borderColor: group.color }}
      onDragOver={(event) => {
        if (!editable) return;
        event.preventDefault();
      }}
      onDrop={(event) => {
        if (!editable) return;
        const itemId = event.dataTransfer.getData("text/plain");
        if (itemId) onMoveItem(itemId, board.id, group.id);
      }}
    >
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />

      <header className="canvas-group-node-header" style={{ background: group.color }}>
        <input
          className="canvas-group-node-title"
          value={group.name}
          disabled={!editable}
          onChange={(event) => onUpdateGroupName(group.id, event.target.value)}
        />
        <button
          type="button"
          className="canvas-group-node-settings"
          onClick={() => onOpenSettings(group.id)}
          title="Editar grupo"
          aria-label="Editar grupo"
        >
          ⚙
        </button>
      </header>

      <ul className="canvas-group-node-items">
        {group.items.map((item) => (
          <li
            key={item.id}
            className="canvas-group-node-item"
            draggable={editable}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)}
          >
            <input
              type="checkbox"
              checked={selectedRowIds.includes(item.id)}
              onChange={() => onToggleRowSelection(item.id)}
              aria-label={`Selecionar ${item.title}`}
            />
            <button type="button" className="canvas-group-node-item-title" onClick={() => onSelectItem(item.id)}>
              {item.title}
            </button>
          </li>
        ))}
        {!group.items.length && <li className="canvas-group-node-empty">Sem leads neste grupo</li>}
      </ul>

      {selectedInGroup.length > 0 && targetGroups.length > 0 && (
        <div className="canvas-group-node-moves">
          <small>{selectedInGroup.length} selecionado(s) - mover para:</small>
          {targetGroups.map((target) => (
            <button key={target.id} type="button" onClick={() => onBulkMoveRows(board.id, target.id)}>
              {target.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
