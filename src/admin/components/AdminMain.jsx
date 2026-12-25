'use client';

import { useRef } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  LogOut,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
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
  featuredFilter,
  draft,
  busy,
  isDirty,
  userEmail,
  labelFor,
  onSignOut,
  onQueryChange,
  onFeaturedFilterChange,
  onSelectEntry,
  onToggleFeatured,
  onCreateRecord,
  onConfirmDelete,
  onDiscardChanges,
  onSaveRecord,
  onOpenRegistration,
  renderFields,
}) {
  const sectionTitle = sectionNames[section] || 'Content';
  const listRef = useRef(null);
  const editorRef = useRef(null);
  const supportsFeatured = !isSingleton && section !== 'announcements';
  const featuredCount = supportsFeatured
    ? entries.filter((item) => Boolean(item?.featured)).length
    : 0;
  const selectedItem = isSingleton ? entries[0] : entries[selected];
  const featuredCount = isSingleton
    ? 0
    : entries.filter((item) => Boolean(item?.featured)).length;

  function handlePickEntry(index) {
    onSelectEntry(index);
    if (typeof window !== 'undefined' && window.innerWidth <= 920 && editorRef.current) {
      window.setTimeout(() => {
        editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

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
          <span className="admin-local-pill" title={userEmail || 'Connected to Supabase'}>
            <span className="admin-live-dot" />
            SUPABASE LIVE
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
                <p>
                  Star any record to feature it on the 3D Facility page. Press Ctrl+S to save edits.
                </p>
              </div>
            </div>
            <div className="admin-heading-actions">
              <div className="admin-stat-pill">
                <span className="active">
                  {entries.length} {entries.length === 1 ? 'RECORD' : 'RECORDS'}
                </span>
                {supportsFeatured ? (
                  <span>{featuredCount} FEATURED</span>
                ) : isSingleton ? (
                  <span>{isDirty ? 'MODIFIED' : 'SYNCED'}</span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="admin-divider" />

          <div className="admin-workspace-meta">
            <span>SUPABASE POSTGRES · REAL-TIME SYNC &amp; STORAGE</span>
            <span>
              {isSingleton
                ? 'SINGLE PROFILE RECORD'
                : supportsFeatured
                  ? 'FEATURED ITEMS APPEAR ON FACILITY PAGE'
                  : 'ALL ACTIVE ITEMS APPEAR IN FACILITY POPUP'}
            </span>
          </div>

          <div className="admin-workspace">
            <section className="admin-list-panel" ref={listRef}>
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

              {supportsFeatured && (
                <div className="admin-filter-chips" role="tablist" aria-label="Filter by featured">
                  {[
                    ['all', `All (${entries.length})`],
                    ['featured', `Featured (${featuredCount})`],
                    ['regular', `Not featured (${entries.length - featuredCount})`],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`admin-chip ${featuredFilter === key ? 'active' : ''}`}
                      onClick={() => onFeaturedFilterChange(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <div className="admin-item-list">
                {visibleEntries.length ? (
                  visibleEntries.map(({ item, index }) => {
                    const { badge, sub } = metaForItem(item);
                    const isSelected = selected === index;
                    const isFeatured = supportsFeatured && Boolean(item?.featured);
                    return (
                      <div
                        key={item?.id || item?.slug || index}
                        className={`admin-item-row ${isSelected ? 'selected' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => handlePickEntry(index)}
                          className={`admin-item ${isSelected ? 'selected' : ''}`}
                        >
                          <RobotFace
                            variant={ROBO_VARIANTS[index % ROBO_VARIANTS.length]}
                            size={28}
                            className="admin-item-robo"
                          />
                          <span className="admin-item-copy">
                            <span className="admin-item-meta">
                              {isFeatured && (
                                <span className="admin-item-badge featured">FEATURED</span>
                              )}
                              {badge && <span className="admin-item-badge">{badge}</span>}
                              <small>{sub}</small>
                            </span>
                            <strong>{labelFor(item, index)}</strong>
                          </span>
                          <ChevronRight size={14} className="admin-item-chevron" />
                        </button>
                        {supportsFeatured && (
                          <button
                            type="button"
                            className={`admin-star-btn ${isFeatured ? 'active' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFeatured(index);
                            }}
                            title={
                              isFeatured
                                ? 'Remove from Facility page'
                                : 'Feature on Facility page'
                            }
                            aria-label={isFeatured ? 'Unfeature item' : 'Feature item'}
                          >
                            <Star size={14} strokeWidth={1.9} fill={isFeatured ? 'currentColor' : 'none'} />
                          </button>
                        )}
                      </div>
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
                    {(query || featuredFilter !== 'all') && (
                      <button
                        type="button"
                        className="admin-secondary-button"
                        onClick={() => {
                          onQueryChange('');
                          onFeaturedFilterChange('all');
                        }}
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="admin-list-foot">
                <span>Star icon controls visibility on the 3D Facility page immediately.</span>
              </div>
            </section>

            <section className="admin-editor-panel" ref={editorRef}>
              <div className="admin-panel-heading editor-head">
                <div className="editor-title-block">
                  <div className="admin-editor-label">
                    <button
                      type="button"
                      className="admin-back-to-list"
                      onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    >
                      <ArrowLeft size={12} /> List
                    </button>
                    {isSingleton ? 'CLUB INFORMATION' : `EDIT ${sectionTitle.toUpperCase()}`}
                    {isDirty && <span className="admin-editor-dirty-tag">· UNSAVED CHANGES</span>}
                  </div>
                  <h2>{selectedLabel}</h2>
                </div>
                <div className="admin-editor-tools">
                  {section === 'events' && !isSingleton && selectedItem && !selectedItem._isNew && onOpenRegistration && (
                    <button
                      type="button"
                      className="admin-secondary-button"
                      onClick={() => onOpenRegistration(selectedItem)}
                      title="Open dynamic form builder, QR code, and participants"
                    >
                      <QrCode size={13} /> Registration &amp; QR
                    </button>
                  )}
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
                  {isDirty ? 'You have unsaved changes' : 'Synced with Supabase Postgres'}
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
              <strong>SUPABASE PROTECTED WORKSPACE</strong>
              <span>Signed in as {userEmail || 'admin'} · Changes sync to Postgres &amp; Storage.</span>
            </div>
            <span className="admin-note-lock">RLS ENABLED</span>
          </div>
        </div>
      </div>
    </section>
  );
}
