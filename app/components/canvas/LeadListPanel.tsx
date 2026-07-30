"use client";

import { useState } from "react";
import type { Group } from "../../types";

export default function LeadListPanel({
  group,
  editable,
  selectedRowIds,
  onSelectItem,
  onToggleRowSelection,
  onAddItem,
  onClose,
}: {
  group: Group;
  editable: boolean;
  selectedRowIds: string[];
  onSelectItem: (itemId: string) => void;
  onToggleRowSelection: (itemId: string) => void;
  onAddItem: (groupId: string, title?: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [newLead, setNewLead] = useState("");

  function commitNewLead() {
    const title = newLead.trim();
    if (!title) return;
    onAddItem(group.id, title);
    setNewLead("");
  }
  const normalized = query.trim().toLowerCase();
  const items = normalized ? group.items.filter((item) => item.title.toLowerCase().includes(normalized)) : group.items;

  return (
    <aside className="canvas-split-panel" aria-label={`Leads da fase ${group.name}`}>
      <header className="canvas-split-header">
        <span className="canvas-split-dot" style={{ background: group.color }} />
        <div className="canvas-split-heading">
          <strong>{group.name}</strong>
          <small>{group.items.length} lead(s)</small>
        </div>
        <button type="button" onClick={onClose} title="Fechar lista" aria-label="Fechar lista">×</button>
      </header>

      <input
        className="canvas-split-search"
        value={query}
        placeholder="Buscar nesta fase..."
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Buscar leads nesta fase"
      />

      <ul className="canvas-split-list">
        {items.map((item) => (
          <li
            key={item.id}
            className={`canvas-split-item${selectedRowIds.includes(item.id) ? " is-selected" : ""}`}
            draggable={editable}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)}
          >
            <input
              type="checkbox"
              checked={selectedRowIds.includes(item.id)}
              onChange={() => onToggleRowSelection(item.id)}
              aria-label={`Selecionar ${item.title}`}
            />
            <button type="button" onClick={() => onSelectItem(item.id)}>{item.title}</button>
          </li>
        ))}
        {!items.length && <li className="canvas-split-empty">{group.items.length ? "Nenhum lead corresponde à busca." : "Sem leads nesta fase."}</li>}
      </ul>

      {editable && (
        <input
          className="canvas-split-add"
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
    </aside>
  );
}
