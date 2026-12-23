'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';

export default function TagListInput({ label, values = [], onChange, placeholder }) {
  const [text, setText] = useState('');

  function commitRaw(raw) {
    const parts = String(raw || '')
      .split(/[,\n;]+/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (!parts.length) return;

    const existing = new Set(values.map((v) => String(v).toLowerCase()));
    const next = [...values];
    for (const part of parts) {
      if (!existing.has(part.toLowerCase())) {
        next.push(part);
        existing.add(part.toLowerCase());
      }
    }
    onChange(next);
    setText('');
  }

  function removeAt(idx) {
    onChange(values.filter((_, i) => i !== idx));
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitRaw(text);
    } else if (event.key === 'Backspace' && !text && values.length > 0) {
      removeAt(values.length - 1);
    }
  }

  function handleChange(event) {
    const nextVal = event.target.value;
    if (nextVal.includes(',') || nextVal.includes('\n')) {
      commitRaw(nextVal);
    } else {
      setText(nextVal);
    }
  }

  return (
    <div className="admin-field admin-field-wide">
      <label>{label}</label>
      <div className="admin-tag-box">
        {values.length > 0 && (
          <div className="admin-tag-list">
            {values.map((item, idx) => (
              <span className="admin-tag-chip" key={`${item}-${idx}`}>
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => removeAt(idx)}
                  aria-label={`Remove ${item}`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="admin-tag-input-row">
          <input
            type="text"
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              if (text.trim()) commitRaw(text);
            }}
            spellCheck={false}
            placeholder={placeholder || `Type and press comma or Enter (e.g. React, Next.js)`}
          />
          <button
            type="button"
            className="admin-tag-add-btn"
            onClick={() => commitRaw(text)}
            disabled={!text.trim()}
            title={`Add ${label.toLowerCase()}`}
          >
            <Plus size={13} /> Add
          </button>
        </div>
      </div>
      <small>Separate items with a comma (,), Enter, or paste a list.</small>
    </div>
  );
}
