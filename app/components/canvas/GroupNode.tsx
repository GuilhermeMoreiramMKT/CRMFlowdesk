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
  onOpenFullList: (groupId: string) => void;
  onAddItem: (groupId: string, title?: string) => void;
};

// Quantos leads a previa do no mostra antes de exigir a lista completa.
const PREVIEW_LIMIT = 8;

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
    onOpenFullList,
    onAddItem,
  } = data as unknown as GroupNodeData;

  const [previewOpen, setPreviewOpen] = useState(true);
  const [newLead, setNewLead] = useState("");

  function commitNewLead() {
    const title = newLead.trim();
    if (!title) return;
    onAddItem(group.id, title);
    setNewLead("");
  }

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
  // Mostra os mais recentes: sao os que acabaram de entrar na fase.
  const hiddenCount = Math.max(0, group.items.length - PREVIEW_LIMIT);
  const previewItems = hiddenCount ? group.items.slice(-PREVIEW_LIMIT) : group.items;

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
            className={`canvas-group-node-toggle nodrag${previewOpen ? " is-open" : ""}`}
            onClick={() => setPreviewOpen((open) => !open)}
            title={previewOpen ? "Recolher prévia" : "Abrir prévia"}
            aria-label={previewOpen ? "Recolher prévia de leads" : "Abrir prévia de leads"}
            aria-expanded={previewOpen}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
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

        {previewOpen && (
          <>
            <ul className="canvas-group-node-items">
              {previewItems.map((item) => (
                <li
                  key={item.id}
                  data-lead-id={item.id}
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

            {editable && (
              <input
                className="canvas-group-node-add nodrag"
                value={newLead}
                placeholder="+ Novo lead"
                onChange={(event) => setNewLead(event.target.value)}
                onBlur={commitNewLead}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commitNewLead();
                  if (event.key === "Escape") setNewLead("");
                }}
                aria-label={`Adicionar lead em ${group.name}`}
              />
            )}

            <button type="button" className="canvas-group-node-full-list nodrag" onClick={() => onOpenFullList(group.id)}>
              {hiddenCount ? `Ver lista completa (+${hiddenCount})` : "Ver lista completa"}
            </button>
          </>
        )}

        {selectedInGroup.length > 0 && targetGroups.length > 0 && (
          <div className="canvas-group-node-moves">
            <small>{selectedInGroup.length} selecionado(s)</small>
            {/* Um unico gatilho: a lista de destinos so aparece no hover, para
                nao encher o no quando a fase tem varias saidas. */}
            <div className="canvas-group-node-move-trigger nodrag">
              <button type="button" className="canvas-group-node-move-button">
                Mover
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                  <path d="M4 8h8M9 5l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <div className="canvas-group-node-move-menu" role="menu">
                {targetGroups.map((target) => (
                  <button key={target.id} type="button" role="menuitem" onClick={() => onBulkMoveRows(board.id, target.id)}>
                    <span className="canvas-move-dot" style={{ background: target.color }} />
                    {target.name}
                  </button>
                ))}
              </div>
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
