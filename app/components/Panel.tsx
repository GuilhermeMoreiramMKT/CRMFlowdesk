"use client";

import type { ReactNode } from "react";

function PanelCloseIcon() {
  return (
    <svg className="mini-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function Panel({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="panel-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <aside className="slide-panel">
        <header>
          <h2>{title}</h2>
          <button onClick={onClose} title="Fechar" aria-label="Fechar"><PanelCloseIcon /></button>
        </header>
        {children}
      </aside>
    </div>
  );
}
