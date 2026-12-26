'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  GripVertical,
  Plus,
  QrCode,
  RefreshCw,
  Settings,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import EventRegistrationForm from '@/components/events/EventRegistrationForm';
import TagListInput from './TagListInput';
import {
  DEFAULT_REGISTRATION_FIELDS,
  OPTIONS_FIELD_TYPES,
  REGISTRATION_FIELD_TYPES,
  REGISTRATION_STATUSES,
  toFieldKey,
} from '@/lib/supabase/registrations';

function toLocalInput(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

export default function RegistrationManager({ event, onBack, onFlash }) {
  const [tab, setTab] = useState('builder'); // builder | preview | settings | qr | participants
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [formTitle, setFormTitle] = useState(`${event?.title || 'Event'} Registration`);
  const [formDesc, setFormDesc] = useState('');
  const [isPublished, setIsPublished] = useState(false);
  const [formVersion, setFormVersion] = useState(1);
  const [fields, setFields] = useState([]);
  const [dragIdx, setDragIdx] = useState(null);
  const [draftField, setDraftField] = useState(null);

  // Settings state
  const [settings, setSettings] = useState({
    registrationEnabled: Boolean(event?.registrationEnabled),
    registrationLimit: event?.registrationLimit ?? '',
    registrationStart: toLocalInput(event?.registrationStart),
    registrationEnd: toLocalInput(event?.registrationEnd),
  });

  // QR state
  const [qrPng, setQrPng] = useState('');
  const [qrSvg, setQrSvg] = useState('');
  const [eventSlug, setEventSlug] = useState(event?.slug || event?.id || '');

  // Participants state
  const [regs, setRegs] = useState([]);
  const [stats, setStats] = useState({ total: 0, verified: 0, pending: 0, cancelled: 0, availableSeats: null, limit: null });
  const [loadingRegs, setLoadingRegs] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [detailReg, setDetailReg] = useState(null);

  const registrationUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/events/${eventSlug}/register`;
  }, [eventSlug]);

  const loadForm = useCallback(async () => {
    if (!event?.id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.id)}/form`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load registration form.');
      if (data.event) {
        setEventSlug(data.event.slug || data.event.id);
        setSettings({
          registrationEnabled: Boolean(data.event.registrationEnabled),
          registrationLimit: data.event.registrationLimit ?? '',
          registrationStart: toLocalInput(data.event.registrationStart),
          registrationEnd: toLocalInput(data.event.registrationEnd),
        });
      }
      if (data.form) {
        setFormTitle(data.form.title || `${event.title} Registration`);
        setFormDesc(data.form.description || '');
        setIsPublished(Boolean(data.form.isPublished));
        setFormVersion(data.form.version || 1);
        setFields(
          (data.form.fields || []).map((f, i) => ({
            ...f,
            fieldKey: f.fieldKey || toFieldKey(f.label, `field_${i + 1}`),
          }))
        );
      } else {
        setFormTitle(`${event.title} Registration`);
        setFormDesc('Fill in your details below to reserve your seat.');
        setFields(
          (data.defaultFields || DEFAULT_REGISTRATION_FIELDS).map((f) => ({
            fieldKey: f.field_key,
            label: f.label,
            fieldType: f.field_type,
            placeholder: f.placeholder,
            isRequired: f.is_required,
            options: f.options || [],
            position: f.position,
          }))
        );
      }
    } catch (err) {
      onFlash('error', err.message);
    } finally {
      setLoading(false);
    }
  }, [event?.id, event?.title, onFlash]);

  const loadRegistrations = useCallback(async () => {
    if (!event?.id) return;
    setLoadingRegs(true);
    try {
      const qs = new URLSearchParams({ status: statusFilter, q: searchQ });
      const res = await fetch(
        `/api/admin/events/${encodeURIComponent(event.id)}/registrations?${qs.toString()}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load registrations.');
      setRegs(data.registrations || []);
      setStats(data.stats || { total: 0, verified: 0, pending: 0, cancelled: 0, availableSeats: null, limit: null });
    } catch (err) {
      onFlash('error', err.message);
    } finally {
      setLoadingRegs(false);
    }
  }, [event?.id, onFlash, searchQ, statusFilter]);

  useEffect(() => {
    loadForm();
  }, [loadForm]);

  useEffect(() => {
    if (tab === 'participants') loadRegistrations();
  }, [tab, loadRegistrations]);

  const generateQr = useCallback(async () => {
    if (!registrationUrl) return;
    try {
      const png = await QRCode.toDataURL(registrationUrl, {
        width: 512,
        margin: 2,
        color: { dark: '#0A0E10', light: '#FFFFFF' },
      });
      const svg = await QRCode.toString(registrationUrl, {
        type: 'svg',
        margin: 2,
        color: { dark: '#0A0E10', light: '#FFFFFF' },
      });
      setQrPng(png);
      setQrSvg(svg);
    } catch (err) {
      onFlash('error', err.message || 'Could not generate QR code.');
    }
  }, [onFlash, registrationUrl]);

  useEffect(() => {
    if (tab === 'qr') generateQr();
  }, [tab, generateQr]);

  async function saveForm(publishFlag = isPublished) {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(event.id)}/form`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formTitle,
          description: formDesc,
          isPublished: publishFlag,
          fields,
          settings: {
            registrationEnabled: settings.registrationEnabled,
            registrationLimit: settings.registrationLimit,
            registrationStart: settings.registrationStart || null,
            registrationEnd: settings.registrationEnd || null,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save form.');
      setIsPublished(Boolean(data.form.isPublished));
      setFormVersion(data.form.version || 1);
      setFields(data.form.fields || []);
      onFlash(
        'success',
        publishFlag ? `Form published (v${data.form.version}).` : 'Form saved as draft.'
      );
    } catch (err) {
      onFlash('error', err.message);
    } finally {
      setSaving(false);
    }
  }

  function addField() {
    setDraftField({
      fieldKey: `custom_field_${Date.now().toString(36)}`,
      label: '',
      fieldType: 'text',
      placeholder: '',
      isRequired: false,
      options: [],
      targetPosition: '',
    });
  }

  function commitNewField() {
    if (!draftField) return;
    const cleanLabel = String(draftField.label || '').trim();
    if (!cleanLabel) {
      onFlash('error', 'Please enter a label for the new field.');
      return;
    }
    const newItem = {
      fieldKey: toFieldKey(cleanLabel, draftField.fieldKey || `custom_field_${Date.now().toString(36)}`),
      label: cleanLabel,
      fieldType: draftField.fieldType || 'text',
      placeholder: String(draftField.placeholder || ''),
      isRequired: Boolean(draftField.isRequired),
      options: OPTIONS_FIELD_TYPES.has(draftField.fieldType) ? draftField.options || [] : [],
      position: fields.length,
    };

    const rawPos = String(draftField.targetPosition ?? '').trim();
    let placedAt = fields.length + 1;

    setFields((prev) => {
      const next = [...prev];
      const parsed = rawPos === '' ? NaN : Number(rawPos);
      if (Number.isFinite(parsed)) {
        const idx = Math.max(0, Math.min(next.length, Math.floor(parsed) - 1));
        next.splice(idx, 0, newItem);
        placedAt = idx + 1;
      } else {
        next.push(newItem);
        placedAt = next.length;
      }
      return next.map((f, i) => ({ ...f, position: i }));
    });

    setDraftField(null);
    onFlash('success', `Added "${cleanLabel}" at position #${placedAt}.`);
  }

  function updateField(idx, patch) {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  }

  function removeField(idx) {
    setFields((prev) => prev.filter((_, i) => i !== idx));
  }

  function moveField(from, to) {
    if (to < 0 || to >= fields.length || from === to) return;
    setFields((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function downloadPng() {
    if (!qrPng) return;
    const a = document.createElement('a');
    a.href = qrPng;
    a.download = `${eventSlug}-registration-qr.png`;
    a.click();
  }

  function downloadSvg() {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${eventSlug}-registration-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(registrationUrl);
      onFlash('success', 'Registration URL copied!');
    } catch {
      onFlash('error', 'Could not copy URL.');
    }
  }

  async function updateRegStatus(regId, nextStatus) {
    try {
      const res = await fetch(
        `/api/admin/events/${encodeURIComponent(event.id)}/registrations/${encodeURIComponent(regId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update status.');
      loadRegistrations();
      onFlash('success', `Status updated to ${nextStatus}.`);
    } catch (err) {
      onFlash('error', err.message);
    }
  }

  async function deleteReg(regId) {
    if (!window.confirm('Permanently delete this registration?')) return;
    try {
      const res = await fetch(
        `/api/admin/events/${encodeURIComponent(event.id)}/registrations/${encodeURIComponent(regId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete registration.');
      if (detailReg?.id === regId) setDetailReg(null);
      loadRegistrations();
      onFlash('success', 'Registration deleted.');
    } catch (err) {
      onFlash('error', err.message);
    }
  }

  function exportCsv() {
    const qs = new URLSearchParams({ status: statusFilter, q: searchQ, format: 'csv' });
    window.open(
      `/api/admin/events/${encodeURIComponent(event.id)}/registrations?${qs.toString()}`,
      '_blank'
    );
  }

  return (
    <section className="admin-main">
      <header className="admin-topbar">
        <div className="admin-breadcrumb">
          <button type="button" className="admin-link-back" onClick={onBack}>
            <ArrowLeft size={13} /> Events
          </button>
          <strong>{event?.title || 'Event'}</strong>
          <span className="admin-dirty-pill" style={{ borderColor: isPublished ? 'rgba(52,211,153,.35)' : undefined, color: isPublished ? '#6ee7b7' : undefined, background: isPublished ? 'rgba(16,185,129,.1)' : undefined }}>
            {isPublished ? `PUBLISHED v${formVersion}` : 'DRAFT'}
          </span>
        </div>
        <div className="admin-top-actions">
          <button
            type="button"
            className="admin-secondary-button"
            onClick={() => saveForm(false)}
            disabled={saving || loading}
          >
            Save Draft
          </button>
          <button
            type="button"
            className="admin-save"
            onClick={() => saveForm(true)}
            disabled={saving || loading}
          >
            {saving ? <span className="admin-button-spinner" /> : <Check size={14} />}
            {saving ? 'Saving...' : isPublished ? 'Update & Publish' : 'Publish Form'}
          </button>
        </div>
      </header>

      <div className="admin-main-scroll">
        <div className="admin-content">
          {/* Sub-navigation Tabs */}
          <div className="admin-reg-tabs" role="tablist">
            {[
              ['builder', 'Form Builder', GripVertical],
              ['preview', 'Live Preview', Eye],
              ['settings', 'Settings', Settings],
              ['qr', 'QR Code', QrCode],
              ['participants', 'Participants', Users],
            ].map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`admin-reg-tab ${tab === key ? 'active' : ''}`}
                onClick={() => setTab(key)}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {!loading && !settings.registrationEnabled && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '10px 14px',
                marginBottom: '14px',
                borderRadius: '10px',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                background: 'rgba(251, 191, 36, 0.08)',
                color: '#fde68a',
                fontSize: '12.5px',
              }}
            >
              <span>
                Public registration is currently <strong>OFF</strong> — the Register button is hidden on the event page.
              </span>
              <button
                type="button"
                className="admin-secondary-button"
                onClick={async () => {
                  const next = { ...settings, registrationEnabled: true };
                  setSettings(next);
                  setSaving(true);
                  try {
                    const res = await fetch(`/api/admin/events/${encodeURIComponent(event.id)}/form`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        title: formTitle,
                        description: formDesc,
                        isPublished,
                        fields,
                        settings: {
                          registrationEnabled: true,
                          registrationLimit: next.registrationLimit,
                          registrationStart: next.registrationStart || null,
                          registrationEnd: next.registrationEnd || null,
                        },
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Could not enable registration.');
                    onFlash('success', 'Public registration enabled! The Register button is now live.');
                  } catch (err) {
                    setSettings((s) => ({ ...s, registrationEnabled: false }));
                    onFlash('error', err.message);
                  } finally {
                    setSaving(false);
                  }
                }}
                disabled={saving}
              >
                Enable Registration Now
              </button>
            </div>
          )}

          {loading ? (
            <div className="admin-empty-list">Loading registration manager...</div>
          ) : tab === 'builder' ? (
            <div className="admin-reg-section">
              <div className="admin-add-user-card">
                <div className="admin-form-fields">
                  <div className="admin-field admin-field-wide">
                    <label>FORM TITLE</label>
                    <input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} />
                  </div>
                  <div className="admin-field admin-field-wide">
                    <label>FORM DESCRIPTION</label>
                    <textarea
                      className="admin-simple-textarea"
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      placeholder="Short instructions for participants..."
                    />
                  </div>
                </div>
              </div>

              <div className="admin-reg-builder-head">
                <h2>CUSTOM FIELDS ({fields.length})</h2>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="admin-secondary-button"
                    onClick={() =>
                      setFields(
                        DEFAULT_REGISTRATION_FIELDS.map((f) => ({
                          fieldKey: f.field_key,
                          label: f.label,
                          fieldType: f.field_type,
                          placeholder: f.placeholder,
                          isRequired: f.is_required,
                          options: f.options || [],
                          position: f.position,
                        }))
                      )
                    }
                  >
                    Load Defaults
                  </button>
                  <button type="button" className="admin-add" onClick={addField}>
                    <Plus size={14} /> Add Field
                  </button>
                </div>
              </div>

              <div className="admin-reg-fields-list">
                {draftField && (
                  <div className="admin-reg-field-card admin-reg-field-draft">
                    <div className="admin-reg-field-top">
                      <span className="admin-drag-handle" style={{ cursor: 'default' }}>
                        <Plus size={14} />
                        <strong>NEW FIELD</strong>
                      </span>
                      <div className="admin-reg-field-controls">
                        <button
                          type="button"
                          className="admin-secondary-button"
                          onClick={() => setDraftField(null)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="admin-save"
                          onClick={commitNewField}
                        >
                          <Check size={14} /> Add to Form
                        </button>
                      </div>
                    </div>

                    <div className="admin-form-fields">
                      <div className="admin-field">
                        <label>LABEL *</label>
                        <input
                          autoFocus
                          value={draftField.label}
                          onChange={(e) =>
                            setDraftField((d) => ({ ...d, label: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitNewField();
                            }
                          }}
                          placeholder="e.g. GitHub Profile, T-Shirt Size..."
                        />
                      </div>
                      <div className="admin-field">
                        <label>FIELD TYPE</label>
                        <select
                          value={draftField.fieldType}
                          onChange={(e) =>
                            setDraftField((d) => ({ ...d, fieldType: e.target.value }))
                          }
                        >
                          {REGISTRATION_FIELD_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="admin-field">
                        <label>PLACEHOLDER</label>
                        <input
                          value={draftField.placeholder}
                          onChange={(e) =>
                            setDraftField((d) => ({ ...d, placeholder: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitNewField();
                            }
                          }}
                          placeholder="Optional hint text..."
                        />
                      </div>
                      <div className="admin-field">
                        <label>POSITION # (blank = end)</label>
                        <input
                          type="number"
                          min="1"
                          max={fields.length + 1}
                          value={draftField.targetPosition}
                          onChange={(e) =>
                            setDraftField((d) => ({ ...d, targetPosition: e.target.value }))
                          }
                          placeholder={`1–${fields.length + 1} (default: ${fields.length + 1})`}
                        />
                      </div>
                      <label className="admin-checkbox-field" style={{ alignSelf: 'end' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(draftField.isRequired)}
                          onChange={(e) =>
                            setDraftField((d) => ({ ...d, isRequired: e.target.checked }))
                          }
                        />
                        <span>Required field</span>
                      </label>

                      {OPTIONS_FIELD_TYPES.has(draftField.fieldType) && (
                        <TagListInput
                          label="OPTIONS"
                          values={draftField.options || []}
                          onChange={(opts) =>
                            setDraftField((d) => ({ ...d, options: opts }))
                          }
                          placeholder="Type option and press comma or Enter..."
                        />
                      )}
                    </div>
                  </div>
                )}

                {fields.map((field, idx) => (
                  <div
                    key={field.fieldKey || idx}
                    className={`admin-reg-field-card ${dragIdx === idx ? 'dragging' : ''}`}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null) moveField(dragIdx, idx);
                      setDragIdx(null);
                    }}
                    onDragEnd={() => setDragIdx(null)}
                  >
                    <div className="admin-reg-field-top">
                      <span className="admin-drag-handle" title="Drag to reorder">
                        <GripVertical size={15} />
                        <strong>#{idx + 1}</strong>
                      </span>
                      <div className="admin-reg-field-controls">
                        <button type="button" className="admin-icon-button" onClick={() => moveField(idx, idx - 1)} disabled={idx === 0} title="Move up">
                          <ArrowUp size={13} />
                        </button>
                        <button type="button" className="admin-icon-button" onClick={() => moveField(idx, idx + 1)} disabled={idx === fields.length - 1} title="Move down">
                          <ArrowDown size={13} />
                        </button>
                        <button type="button" className="admin-icon-button danger" onClick={() => removeField(idx)} title="Delete field">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div className="admin-form-fields">
                      <div className="admin-field">
                        <label>LABEL</label>
                        <input
                          value={field.label}
                          onChange={(e) => updateField(idx, { label: e.target.value })}
                        />
                      </div>
                      <div className="admin-field">
                        <label>FIELD TYPE</label>
                        <select
                          value={field.fieldType}
                          onChange={(e) => updateField(idx, { fieldType: e.target.value })}
                        >
                          {REGISTRATION_FIELD_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="admin-field">
                        <label>PLACEHOLDER</label>
                        <input
                          value={field.placeholder || ''}
                          onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                        />
                      </div>
                      <label className="admin-checkbox-field" style={{ alignSelf: 'end' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(field.isRequired)}
                          onChange={(e) => updateField(idx, { isRequired: e.target.checked })}
                        />
                        <span>Required field</span>
                      </label>

                      {OPTIONS_FIELD_TYPES.has(field.fieldType) && (
                        <TagListInput
                          label="OPTIONS"
                          values={field.options || []}
                          onChange={(opts) => updateField(idx, { options: opts })}
                          placeholder="Type option and press comma or Enter..."
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'preview' ? (
            <div className="admin-reg-preview-wrap">
              <div className="admin-reg-preview-card">
                <EventRegistrationForm
                  eventSlug={eventSlug}
                  title={formTitle}
                  description={formDesc}
                  fields={fields}
                  previewMode
                />
              </div>
            </div>
          ) : tab === 'settings' ? (
            <div className="admin-add-user-card">
              <div className="admin-form-fields">
                <label className="admin-checkbox-field admin-field-wide is-featured-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.registrationEnabled)}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, registrationEnabled: e.target.checked }))
                    }
                  />
                  <span>Enable Public Registration for this Event</span>
                </label>

                <div className="admin-field">
                  <label>MAX CAPACITY (blank = unlimited)</label>
                  <input
                    type="number"
                    min="0"
                    value={settings.registrationLimit}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, registrationLimit: e.target.value }))
                    }
                    placeholder="e.g. 100"
                  />
                </div>
                <div className="admin-field">
                  <label>PUBLIC REGISTRATION URL</label>
                  <input value={registrationUrl} readOnly />
                </div>
                <div className="admin-field">
                  <label>REGISTRATION START</label>
                  <input
                    type="datetime-local"
                    value={settings.registrationStart}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, registrationStart: e.target.value }))
                    }
                  />
                </div>
                <div className="admin-field">
                  <label>REGISTRATION END</label>
                  <input
                    type="datetime-local"
                    value={settings.registrationEnd}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, registrationEnd: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="admin-save" onClick={() => saveForm(isPublished)} disabled={saving}>
                  <Check size={14} /> Save Settings
                </button>
              </div>
            </div>
          ) : tab === 'qr' ? (
            <div className="admin-qr-panel">
              <div className="admin-qr-box">
                {qrPng ? (
                  <img src={qrPng} alt={`QR code for ${event?.title}`} className="admin-qr-img" />
                ) : (
                  <div className="admin-empty-list">Generating QR code...</div>
                )}
              </div>
              <div className="admin-qr-info">
                <h2>EVENT REGISTRATION QR</h2>
                <p>Scan this code to open the live public registration page directly.</p>
                <div className="admin-qr-url">
                  <code>{registrationUrl}</code>
                </div>
                <div className="admin-qr-actions">
                  <button type="button" className="admin-save" onClick={downloadPng}>
                    <Download size={14} /> Download PNG
                  </button>
                  <button type="button" className="admin-secondary-button" onClick={downloadSvg}>
                    <Download size={14} /> Download SVG
                  </button>
                  <button type="button" className="admin-secondary-button" onClick={copyUrl}>
                    <Copy size={14} /> Copy URL
                  </button>
                  <button type="button" className="admin-secondary-button" onClick={generateQr}>
                    <RefreshCw size={14} /> Regenerate
                  </button>
                  <a
                    href={registrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-secondary-button"
                  >
                    <ExternalLink size={14} /> Open Page
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="admin-reg-section">
              {/* Stats Grid */}
              <div className="admin-reg-stats">
                <div className="admin-reg-stat"><span>TOTAL</span><strong>{stats.total}</strong></div>
                <div className="admin-reg-stat"><span>VERIFIED</span><strong>{stats.verified}</strong></div>
                <div className="admin-reg-stat"><span>PENDING</span><strong>{stats.pending}</strong></div>
                <div className="admin-reg-stat"><span>CANCELLED</span><strong>{stats.cancelled}</strong></div>
                <div className="admin-reg-stat">
                  <span>SEATS LEFT</span>
                  <strong>{stats.availableSeats === null ? '∞' : stats.availableSeats}</strong>
                </div>
              </div>

              {/* Toolbar */}
              <div className="admin-reg-toolbar">
                <input
                  className="admin-reg-search"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search ID, name, email, or phone..."
                />
                <select
                  className="admin-role-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {REGISTRATION_STATUSES.map((s) => (
                    <option key={s} value={s}>{s.toUpperCase()}</option>
                  ))}
                </select>
                <button type="button" className="admin-secondary-button" onClick={loadRegistrations}>
                  <RefreshCw size={13} /> Refresh
                </button>
                <button type="button" className="admin-save" onClick={exportCsv}>
                  <Download size={14} /> Export CSV
                </button>
              </div>

              {/* Participant Table */}
              <div className="admin-reg-table-wrap">
                {loadingRegs ? (
                  <div className="admin-empty-list">Loading participants...</div>
                ) : regs.length === 0 ? (
                  <div className="admin-empty-list">No registrations found.</div>
                ) : (
                  <table className="admin-reg-table">
                    <thead>
                      <tr>
                        <th>Reg ID</th>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {regs.map((r) => (
                        <tr key={r.id}>
                          <td><code>{r.registrationNumber}</code></td>
                          <td><strong>{r.fullName}</strong></td>
                          <td>{r.email}</td>
                          <td>{r.phone || '—'}</td>
                          <td>{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '—'}</td>
                          <td>
                            <select
                              className="admin-role-select"
                              value={r.status}
                              onChange={(e) => updateRegStatus(r.id, e.target.value)}
                            >
                              {REGISTRATION_STATUSES.map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button type="button" className="admin-secondary-button" onClick={() => setDetailReg(r)}>
                                Details
                              </button>
                              <button type="button" className="admin-icon-button danger" onClick={() => deleteReg(r.id)} title="Delete">
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Response Detail Modal */}
      {detailReg && (
        <div className="admin-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setDetailReg(null); }}>
          <section className="admin-delete-modal" style={{ width: 'min(540px, 100%)', maxHeight: '82vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <div className="admin-editor-label">{detailReg.registrationNumber} · v{detailReg.formVersion}</div>
                <h2 style={{ margin: 0 }}>{detailReg.fullName}</h2>
              </div>
              <button type="button" className="admin-icon-button" onClick={() => setDetailReg(null)}>
                <X size={15} />
              </button>
            </div>
            <div style={{ display: 'grid', gap: '10px' }}>
              {Object.entries(detailReg.answers || {}).map(([k, v]) => {
                const snap = (detailReg.formSnapshot || []).find((f) => (f.field_key || f.fieldKey) === k);
                const label = snap?.label || k;
                const display = Array.isArray(v) ? v.join(', ') : String(v || '—');
                return (
                  <div key={k} className="admin-reg-detail-row">
                    <span>{label}</span>
                    <strong>{display}</strong>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
