"use client";

import { useState } from "react";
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
  onAddLinkedGroup: (sourceGroupId: string) => void;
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
    onAddLinkedGroup,
  } = data as unknown as GroupNodeData;

  // Nome fica em rascunho local e so vai para o board no blur/Enter. Gravar a
  // cada tecla reescrevia o workspace inteiro e remontava o no, fazendo o campo
  // perder o foco no meio da digitacao.
  const [nameDraft, setNameDraft] = useState(group.name);
  const [syncedName, setSyncedName] = useState(group.name);
  if (group.name !== syncedName) {
    setSyncedName(group.name);
    setNameDraft(group.name);
  }

  const outgoing = (board.connections ?? []).filter((connection) => connection.sourceGroupId === group.id);
  const targetGroups = outgoing
    .map((connection) => board.groups.find((candidate) => candidate.id === connection.targetGroupId))
    .filter((candidate): candidate is Group => Boolean(candidate));
  const selectedInGroup = group.items.filter((item) => selectedRowIds.includes(item.id));

  return (
    <div className="canvas-group-shell" data-canvas-group-id={group.id}>
      <div
        className="canvas-group-node"
        style={{ "--group-color": group.color } as React.CSSProperties}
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

        <header className="canvas-group-node-header">
          <span className="canvas-group-node-dot" />
          <input
            className="canvas-group-node-title nodrag"
            value={nameDraft}
            disabled={!editable}
            onChange={(event) => setNameDraft(event.target.value)}
            onBlur={() => {
              const trimmed = nameDraft.trim();
              if (!trimmed) {
                setNameDraft(group.name);
                return;
              }
              if (trimmed !== group.name) onUpdateGroupName(group.id, trimmed);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") {
                setNameDraft(group.name);
                event.currentTarget.blur();
              }
            }}
            aria-label="Nome da fase"
          />
          <span className="canvas-group-node-count">{group.items.length}</span>
          <button
            type="button"
            className="canvas-group-node-settings nodrag"
            onClick={() => onOpenSettings(group.id)}
            title="Editar fase"
            aria-label="Editar fase"
          >
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
              <circle cx="8" cy="3" r="1.3" fill="currentColor" />
              <circle cx="8" cy="8" r="1.3" fill="currentColor" />
              <circle cx="8" cy="13" r="1.3" fill="currentColor" />
            </svg>
          </button>
        </header>

        <ul className="canvas-group-node-items">
          {group.items.map((item) => (
            <li
              key={item.id}
              className={`canvas-group-node-item${selectedRowIds.includes(item.id) ? " is-selected" : ""}`}
              draggable={editable}
              onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)}
            >
              <input
                type="checkbox"
                className="nodrag"
                checked={selectedRowIds.includes(item.id)}
                onChange={() => onToggleRowSelection(item.id)}
                aria-label={`Selecionar ${item.title}`}
              />
              <button type="button" className="canvas-group-node-item-title nodrag" onClick={() => onSelectItem(item.id)}>
                {item.title}
              </button>
            </li>
          ))}
          {!group.items.length && <li className="canvas-group-node-empty">Sem leads nesta fase</li>}
        </ul>

        {selectedInGroup.length > 0 && targetGroups.length > 0 && (
          <div className="canvas-group-node-moves">
            <small>{selectedInGroup.length} selecionado(s) — mover para:</small>
            <div className="canvas-group-node-moves-buttons">
              {targetGroups.map((target) => (
                <button key={target.id} type="button" className="nodrag" onClick={() => onBulkMoveRows(board.id, target.id)}>
                  {target.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {editable && (
        <button
          type="button"
          className="canvas-group-add-linked nodrag"
          onClick={() => onAddLinkedGroup(group.id)}
          title="Criar fase ligada a esta"
          aria-label="Criar fase ligada a esta"
        >
          +
        </button>
      )}
    </div>
  );
}
