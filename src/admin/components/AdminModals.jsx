'use client';

import { AlertTriangle, Trash2 } from 'lucide-react';

export function DeleteModal({ label, onCancel, onConfirm }) {
  return (
    <div
      className="admin-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section className="admin-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title">
        <div className="admin-delete-icon">
          <Trash2 size={18} />
        </div>
        <h2 id="delete-title">Delete this item?</h2>
        <p>
          <strong>{label}</strong> will be removed from the local content store immediately.
        </p>
        <div className="admin-modal-actions">
          <button type="button" onClick={onCancel}>
            Keep item
          </button>
          <button type="button" className="confirm" onClick={onConfirm}>
            Delete item
          </button>
        </div>
      </section>
    </div>
  );
}

export function UnsavedModal({ label, onCancel, onDiscard }) {
  return (
    <div
      className="admin-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section className="admin-delete-modal" role="dialog" aria-modal="true" aria-labelledby="unsaved-title">
        <div className="admin-delete-icon warning">
          <AlertTriangle size={18} />
        </div>
        <h2 id="unsaved-title">Unsaved changes</h2>
        <p>
          You have unsaved edits in <strong>{label}</strong>. Discard them and continue?
        </p>
        <div className="admin-modal-actions">
          <button type="button" onClick={onCancel}>
            Stay &amp; edit
          </button>
          <button type="button" className="confirm-white" onClick={onDiscard}>
            Discard &amp; continue
          </button>
        </div>
      </section>
    </div>
  );
}
