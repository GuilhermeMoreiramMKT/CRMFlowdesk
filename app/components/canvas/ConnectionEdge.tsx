"use client";

import { useState } from "react";
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from "@xyflow/react";

export type ConnectionEdgeData = {
  label?: string;
  editable: boolean;
  onUpdateLabel: (connectionId: string, label: string) => void;
  onDelete: (connectionId: string) => void;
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
  const { label, editable, onUpdateLabel, onDelete } = (data ?? {}) as ConnectionEdgeData;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(label ?? "");
  const [edgePath, labelX, labelY] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });

  function commit() {
    setEditing(false);
    onUpdateLabel?.(id, draft.trim());
  }

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} />
      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: "all",
          }}
          className="canvas-edge-label"
        >
          {editing ? (
            <input
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commit}
              onKeyDown={(event) => event.key === "Enter" && commit()}
            />
          ) : (
            <span onDoubleClick={() => editable && setEditing(true)}>{label || "conectar"}</span>
          )}
          {editable && (
            <button type="button" className="canvas-edge-delete" onClick={() => onDelete?.(id)} aria-label="Remover conexão">
              ×
            </button>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
