"use client";

import { useEffect, useRef, useState } from "react";
import type { NodeProps } from "@xyflow/react";
import type { CanvasNote } from "../../types";

export type NoteNodeData = {
  note: CanvasNote;
  editable: boolean;
  onUpdateText: (noteId: string, text: string) => void;
  onDelete: (noteId: string) => void;
};

export default function NoteNode({ data }: NodeProps) {
  const { note, editable, onUpdateText, onDelete } = data as unknown as NoteNodeData;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.text);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  function commit() {
    setEditing(false);
    const trimmed = draft.trim();
    if (!trimmed) {
      onDelete(note.id);
      return;
    }
    if (trimmed !== note.text) onUpdateText(note.id, trimmed);
  }

  if (editing) {
    return (
      <textarea
        ref={inputRef}
        className="canvas-note canvas-note-input nodrag"
        value={draft}
        rows={2}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            commit();
          }
          if (event.key === "Escape") {
            setDraft(note.text);
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <div
      className="canvas-note"
      onDoubleClick={() => {
        if (!editable) return;
        setDraft(note.text);
        setEditing(true);
      }}
      title={editable ? "Clique duplo para editar" : undefined}
    >
      <span>{note.text}</span>
      {editable && (
        <button type="button" className="canvas-note-delete nodrag" onClick={() => onDelete(note.id)} aria-label="Remover texto">
          ×
        </button>
      )}
    </div>
  );
}
