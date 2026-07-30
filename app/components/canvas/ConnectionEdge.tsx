"use client";

import { useEffect, useRef, useState } from "react";
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from "@xyflow/react";

export type ConnectionEdgeData = {
  label?: string;
  editable: boolean;
  /** Quantos leads estao selecionados na fase de origem desta ligacao. */
  selectedCount: number;
  onUpdateLabel: (connectionId: string, label: string) => void;
  onDelete: (connectionId: string) => void;
  onMoveSelected: () => void;
};

export default function ConnectionEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps) {
  const { label, editable, selectedCount, onUpdateLabel, onDelete, onMoveSelected } = (data ?? {}) as ConnectionEdgeData;
  const [editing, setEditing] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [draft, setDraft] = useState(label ?? "");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [edgePath, labelX, labelY] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  function commit() {
    setEditing(false);
    onUpdateLabel?.(id, draft.trim());
  }

  function startEditing() {
    if (!editable) return;
    setDraft(label ?? "");
    setEditing(true);
  }

  // Sem rotulo e sem o mouse por perto a aresta fica limpa: nada de placeholder.
  const showChip = editing || hovered || Boolean(label);

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} />
      <path
        d={edgePath}
        fill="none"
        strokeWidth={18}
        stroke="transparent"
        className="canvas-edge-hitbox"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      />

      {/* Atalho de movimentacao: com leads selecionados na fase de origem, uma
          seta verde percorre a curva ate a proxima fase. Clicar move a selecao. */}
      {selectedCount > 0 && (
        <g
          className="canvas-edge-mover"
          onClick={onMoveSelected}
          role="button"
          tabIndex={0}
          aria-label={`Mover ${selectedCount} lead(s) para a próxima fase`}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") onMoveSelected?.();
          }}
        >
          <circle className="canvas-edge-mover-halo" r="11" />
          <path className="canvas-edge-mover-arrow" d="M-3.5 -4.5 L4 0 L-3.5 4.5 Z" />
          <animateMotion dur="2.2s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
            <mpath href={`#${id}`} />
          </animateMotion>
        </g>
      )}
      {showChip && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
            }}
            className="canvas-edge-label nodrag nopan"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
          >
            {editing ? (
              <input
                ref={inputRef}
                value={draft}
                placeholder="ex: não respondeu"
                onChange={(event) => setDraft(event.target.value)}
                onBlur={commit}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commit();
                  if (event.key === "Escape") setEditing(false);
                }}
              />
            ) : (
              <>
                {label ? (
                  <span onDoubleClick={startEditing} title="Clique duplo para editar">{label}</span>
                ) : (
                  editable && (
                    <button type="button" className="canvas-edge-action" onClick={startEditing} title="Adicionar texto">
                      + texto
                    </button>
                  )
                )}
                {editable && hovered && (
                  <button type="button" className="canvas-edge-action danger" onClick={() => onDelete?.(id)} aria-label="Remover conexão">
                    ×
                  </button>
                )}
              </>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
