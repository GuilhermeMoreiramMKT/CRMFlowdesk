"use client";

import { useState } from "react";
import Panel from "../Panel";
import type { Group, Script } from "../../types";

const GROUP_COLORS = ["#4f8cff", "#6b55d9", "#2ecc9a", "#f5a623", "#ff5c7c", "#22b8cf", "#8c6dfd"];

function cryptoId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10);
}

export default function GroupSidePanel({
  group,
  editable,
  onUpdateGroup,
  onClose,
}: {
  group: Group;
  editable: boolean;
  onUpdateGroup: (groupId: string, patch: Partial<Pick<Group, "name" | "color" | "scripts">>) => void;
  onClose: () => void;
}) {
  const scripts = group.scripts ?? [];
  const [expanded, setExpanded] = useState(true);

  function addScript() {
    const next: Script = { id: cryptoId(), title: `Script ${scripts.length + 1}`, body: "" };
    onUpdateGroup(group.id, { scripts: [...scripts, next] });
  }

  function updateScript(scriptId: string, patch: Partial<Pick<Script, "title" | "body">>) {
    onUpdateGroup(group.id, {
      scripts: scripts.map((script) => (script.id === scriptId ? { ...script, ...patch } : script)),
    });
  }

  function removeScript(scriptId: string) {
    onUpdateGroup(group.id, { scripts: scripts.filter((script) => script.id !== scriptId) });
  }

  return (
    <Panel title="Editar grupo" onClose={onClose}>
      <div className="item-detail drawer-detail">
        <label className="field-label">
          Nome
          <input
            value={group.name}
            disabled={!editable}
            onChange={(event) => onUpdateGroup(group.id, { name: event.target.value })}
          />
        </label>

        <div className="field-label">
          Cor
          <div className="canvas-color-swatches">
            {GROUP_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className="canvas-color-swatch"
                style={{ background: color, outline: color === group.color ? "2px solid #111" : "none" }}
                disabled={!editable}
                aria-label={`Cor ${color}`}
                onClick={() => onUpdateGroup(group.id, { color })}
              />
            ))}
          </div>
        </div>

        <details className="drawer-section" open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
          <summary><h3 style={{ display: "inline" }}>Scripts ({scripts.length})</h3></summary>

          {scripts.map((script) => (
            <div key={script.id} className="script-item">
              <input
                value={script.title}
                disabled={!editable}
                onChange={(event) => updateScript(script.id, { title: event.target.value })}
                aria-label="Título do script"
              />
              <textarea
                value={script.body}
                disabled={!editable}
                rows={4}
                onChange={(event) => updateScript(script.id, { body: event.target.value })}
                aria-label="Texto do script"
              />
              <div className="script-item-actions">
                <button type="button" onClick={() => navigator.clipboard?.writeText(script.body)}>Copiar</button>
                {editable && (
                  <button type="button" onClick={() => removeScript(script.id)}>Remover</button>
                )}
              </div>
            </div>
          ))}

          {editable && (
            <button type="button" onClick={addScript}>+ Adicionar script</button>
          )}
        </details>
      </div>
    </Panel>
  );
}
