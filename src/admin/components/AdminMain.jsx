'use client';

import {
  Check,
  ChevronRight,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';
import { ROBO_VARIANTS } from '../lib/constants';
import { metaForItem } from '../lib/helpers';

export default function AdminMain({
  section,
  sectionNames,
  collections,
  isSingleton,
  entries,
  visibleEntries,
  selected,
  selectedLabel,
  query,
  draft,
  busy,
  isDirty,
  labelFor,
  onSignOut,
  onQueryChange,
  onSelectEntry,
  onCreateRecord,
  onConfirmDelete,
  onDiscardChanges,
  onSaveRecord,
  renderFields,
}) {
  const sectionTitle = sectionNames[section] || 'Content';

  return (
    <section className="admin-main">
      <header className="admin-topbar">
        <div className="admin-breadcrumb">
          <span>CONTENT</span>
          <ChevronRight size={13} />
          <strong>{sectionTitle.toUpperCase()}</strong>
          {isDirty && <span className="admin-dirty-pill">UNSAVED</span>}
        </div>
        <div className="admin-top-actions">
          <span className="admin-local-pill">
            <span className="admin-live-dot" />
            LOCAL ONLY
          </span>
          <button type="button" className="admin-logout" onClick={onSignOut}>
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      <div className="admin-main-scroll">
        <div className="admin-content">
          <div className="admin-heading-row">
            <div className="admin-heading-main">
              <RobotFace
                variant={busy ? 'focused' : isDirty ? 'curious' : 'analytical'}
                size={52}
                className="admin-heading-robo"
              />
              <div>
                <div className="admin-kicker">
                  CONTENT MANAGEMENT <span>·</span>{' '}
                  {String(Object.keys(collections).length).padStart(2, '0')} SECTIONS
                </div>
                <h1>{sectionTitle.toUpperCase()}</h1>
                <p>Select a record to edit its details. Press Ctrl+S anytime to save.</p>
              </div>
            </div>
            <div className="admin-heading-actions">
              <div className="admin-stat-pill">
                <span className="active">
                  {entries.length} {entries.length === 1 ? 'RECORD' : 'RECORDS'}
                </span>
                <span>{isDirty ? 'MODIFIED' : 'SYNCED'}</span>
              </div>
            </div>
          </div>

          <div className="admin-divider" />

          <div className="admin-workspace-meta">
            <span>VERIFIED LOCAL RECORDS · AUTO-BACKUP ON SAVE</span>
            <span>{isSingleton ? 'SINGLE PROFILE RECORD' : 'CLICK AN ITEM TO EDIT'}</span>
          </div>

          <div className="admin-workspace">
            <section className="admin-list-panel">
              <div className="admin-panel-heading">
                <div>
                  <h2>CONTENT ITEMS</h2>
                  <span>
                    {visibleEntries.length} of {entries.length} shown
                  </span>
                </div>
                {!isSingleton && (
                  <button type="button" className="admin-add" onClick={onCreateRecord}>
                    <Plus size={14} /> New item
                  </button>
                )}
              </div>

              <label className="admin-search">
                <Search size={14} />
                <input
                  value={query}
                  onChange={(event) => onQueryChange(event.target.value)}
                  placeholder="Filter records..."
                />
                {query && (
                  <button
                    type="button"
                    className="admin-search-clear"
                    onClick={() => onQueryChange('')}
                    aria-label="Clear filter"
                  >
                    <X size={13} />
                  </button>
                )}
              </label>

              <div className="admin-item-list">
                {visibleEntries.length ? (
                  visibleEntries.map(({ item, index }) => {
                    const { badge, sub } = metaForItem(item);
                    const isSelected = selected === index;
                    return (
                      <button
                        key={item?.id || item?.slug || index}
                        type="button"
                        onClick={() => onSelectEntry(index)}
                        className={`admin-item ${isSelected ? 'selected' : ''}`}
                      >
                        <RobotFace
                          variant={ROBO_VARIANTS[index % ROBO_VARIANTS.length]}
                          size={28}
                          className="admin-item-robo"
                        />
                        <span className="admin-item-copy">
                          <span className="admin-item-meta">
                            {badge && <span className="admin-item-badge">{badge}</span>}
                            <small>{sub}</small>
                          </span>
                          <strong>{labelFor(item, index)}</strong>
                        </span>
                        <ChevronRight size={14} />
                      </button>
                    );
                  })
                ) : (
                  <div className="admin-empty-list">
                    <p>{entries.length ? 'No matching records found.' : 'No items in this section yet.'}</p>
                    {!isSingleton && !entries.length && (
                      <button type="button" className="admin-secondary-button" onClick={onCreateRecord}>
                        <Plus size={13} /> Create first item
                      </button>
                    )}
                    {query && (
                      <button type="button" className="admin-secondary-button" onClick={() => onQueryChange('')}>
                        Clear filter
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="admin-list-foot">
                <span>Local JSON datastore. Edits reflect immediately on the site.</span>
              </div>
            </section>

            <section className="admin-editor-panel">
              <div className="admin-panel-heading editor-head">
                <div className="editor-title-block">
                  <div className="admin-editor-label">
                    {isSingleton ? 'CLUB INFORMATION' : `EDIT ${sectionTitle.toUpperCase()}`}
                    {isDirty && <span className="admin-editor-dirty-tag">· UNSAVED CHANGES</span>}
                  </div>
                  <h2>{selectedLabel}</h2>
                </div>
                <div className="admin-editor-tools">
                  {isDirty && (
                    <button
                      type="button"
                      className="admin-secondary-button"
                      onClick={onDiscardChanges}
                      disabled={busy}
                      title="Revert unsaved edits"
                    >
                      <RotateCcw size={13} /> Discard
                    </button>
                  )}
                  {!isSingleton && entries.length > 0 && (
                    <button
                      type="button"
                      className="admin-icon-button danger"
                      title="Delete this item"
                      onClick={onConfirmDelete}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              <div className="admin-friendly-form">
                {draft && Object.keys(draft).length ? (
                  renderFields()
                ) : (
                  <div className="admin-empty-list">
                    <p>Select an item from the list to edit its fields.</p>
                  </div>
                )}
              </div>

              <div className="admin-editor-footer">
                <span className={isDirty ? 'dirty' : ''}>
                  <ShieldCheck size={14} />
                  {isDirty ? 'You have unsaved changes' : 'All changes saved locally'}
                </span>
                <div className="admin-editor-footer-actions">
                  <kbd className="admin-kbd">Ctrl+S</kbd>
                  <button
                    type="button"
                    className={`admin-save ${isDirty ? 'is-dirty' : ''}`}
                    onClick={onSaveRecord}
                    disabled={busy || (!isSingleton && entries.length === 0)}
                  >
                    {busy ? <span className="admin-button-spinner" /> : <Check size={15} />}
                    {busy ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </div>
            </section>
          </div>

          <div className="admin-bottom-note">
            <div className="admin-note-icon">
              <ShieldCheck size={16} />
            </div>
            <div>
              <strong>PRIVATE LOCAL WORKSPACE</strong>
              <span>Changes stay on this machine while the local admin server is running.</span>
            </div>
            <span className="admin-note-lock">SESSION PROTECTED</span>
          </div>
        </div>
      </div>
    </section>
  );
}
