'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Mail,
  Paperclip,
  Send,
  Trash2,
} from 'lucide-react';

const BATCH_SIZE = 10;

function interpolatePreview(template, row = {}) {
  const normalized = {};
  Object.entries(row).forEach(([k, v]) => {
    normalized[String(k).trim().toLowerCase()] = v == null ? '' : String(v).trim();
  });
  return String(template || '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, rawKey) => {
    const key = String(rawKey).trim().toLowerCase();
    return normalized[key] ?? `{{${rawKey}}}`;
  });
}

function csvCell(v) {
  const str = String(v ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function MailerPanel({ onSignOut, onFlash }) {
  const [config, setConfig] = useState({ configured: null, defaultSenderEmail: '', defaultSenderName: 'AI Club MITS Gwalior' });
  const [senderName, setSenderName] = useState('AI Club MITS Gwalior');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('Hello {{name}} — Your AI Club Pass ({{code}})');
  const [body, setBody] = useState(
    'Hi {{name}},\n\nThank you for participating with AI Club, MITS Gwalior.\n\nYour unique code is: {{code}}\n\nPlease keep this email handy for verification.\n\nBest regards,\nAI Club Team'
  );

  // Sheet state
  const [fileName, setFileName] = useState('');
  const [columns, setColumns] = useState([]);
  const [rows, setRows] = useState([]);
  const [emailCol, setEmailCol] = useState('');
  const [nameCol, setNameCol] = useState('');
  const [previewIdx, setPreviewIdx] = useState(0);

  // Attachment state
  const [attachment, setAttachment] = useState(null); // { name, content (base64), size }

  // Sending state
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, sent: 0, failed: 0 });
  const [failures, setFailures] = useState([]);
  const bodyRef = useRef(null);

  useEffect(() => {
    fetch('/api/admin/mailer', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.configured === 'boolean') {
          setConfig(data);
          setSenderEmail(data.defaultSenderEmail || '');
          setSenderName(data.defaultSenderName || 'AI Club MITS Gwalior');
        }
      })
      .catch(() => {});
  }, []);

  function handleSheetUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const parsed = XLSX.utils.sheet_to_json(ws, { defval: '' });
        if (!parsed.length) {
          onFlash('error', 'The uploaded file has no data rows.');
          return;
        }
        const cols = Object.keys(parsed[0]).filter((c) => !c.startsWith('__EMPTY'));
        setColumns(cols);
        setRows(parsed);
        setFileName(file.name);
        setPreviewIdx(0);
        setFailures([]);
        setProgress({ done: 0, total: 0, sent: 0, failed: 0 });

        const guessEmail = cols.find((c) => /mail|e-mail/i.test(c)) || cols[0] || '';
        const guessName = cols.find((c) => /name|student|participant/i.test(c)) || '';
        setEmailCol(guessEmail);
        setNameCol(guessName);
        onFlash('success', `Loaded ${parsed.length} rows from ${file.name}.`);
      } catch (err) {
        onFlash('error', err?.message || 'Could not parse spreadsheet.');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  }

  function handleAttachmentUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onFlash('error', 'Attachment must be 4 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setAttachment({ name: file.name, content: base64, size: file.size });
      onFlash('success', `Attached ${file.name}.`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function insertPlaceholder(col) {
    const token = `{{${col}}}`;
    const el = bodyRef.current;
    if (!el) {
      setBody((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = `${body.slice(0, start)}${token}${body.slice(end)}`;
    setBody(next);
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    }, 10);
  }

  const previewRow = rows[previewIdx] || {};
  const previewSubject = useMemo(() => interpolatePreview(subject, previewRow), [subject, previewRow]);
  const previewBody = useMemo(() => interpolatePreview(body, previewRow), [body, previewRow]);

  async function handleSendAll() {
    if (!rows.length) {
      onFlash('error', 'Upload an Excel or CSV file first.');
      return;
    }
    if (!emailCol) {
      onFlash('error', 'Select which column contains the email addresses.');
      return;
    }
    if (!subject.trim() || !body.trim()) {
      onFlash('error', 'Subject and message body are required.');
      return;
    }
    if (!window.confirm(`Send ${rows.length} personalized emails via Brevo now?`)) return;

    setSending(true);
    setFailures([]);
    const total = rows.length;
    let sent = 0;
    let failed = 0;
    let done = 0;
    const allFailures = [];
    setProgress({ done: 0, total, sent: 0, failed: 0 });

    try {
      for (let i = 0; i < total; i += BATCH_SIZE) {
        const chunk = rows.slice(i, i + BATCH_SIZE).map((r) => ({
          email: String(r[emailCol] || '').trim(),
          name: nameCol ? String(r[nameCol] || '').trim() : '',
          row: r,
        }));

        const res = await fetch('/api/admin/mailer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderName,
            senderEmail,
            subject,
            body,
            recipients: chunk,
            attachment: attachment ? { name: attachment.name, content: attachment.content } : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Batch send failed.');
        }

        sent += data.sent || 0;
        failed += data.failed || 0;
        done += chunk.length;
        (data.results || []).forEach((r) => {
          if (!r.ok) allFailures.push(r);
        });
        setProgress({ done, total, sent, failed });
      }

      setFailures(allFailures);
      onFlash(
        failed === 0 ? 'success' : 'error',
        `Finished: ${sent} sent, ${failed} failed.`
      );
    } catch (err) {
      setFailures(allFailures);
      onFlash('error', err?.message || 'Could not complete email dispatch.');
    } finally {
      setSending(false);
    }
  }

  function downloadFailuresCsv() {
    const lines = ['email,error', ...failures.map((f) => `${csvCell(f.email)},${csvCell(f.error)}`)];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'failed-emails.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section className="admin-main">
      <header className="admin-topbar">
        <div className="admin-breadcrumb">
          <span>TOOLS</span>
          <ChevronRight size={13} />
          <strong>MAIL DISPATCH</strong>
        </div>
        <div className="admin-top-actions">
          {onSignOut && (
            <button type="button" className="admin-logout" onClick={onSignOut}>
              Sign out
            </button>
          )}
        </div>
      </header>

      <div className="admin-main-scroll">
        <div className="admin-content">
          <div className="admin-heading-row">
            <div className="admin-heading-main">
              <div>
                <div className="admin-kicker">BREVO BULK MAILER</div>
                <h1>MAIL DISPATCH</h1>
                <p>Upload an Excel or CSV sheet and send personalized emails with unique codes.</p>
              </div>
            </div>
            <div className="admin-stat-pill">
              <span className={config.configured ? 'active' : ''}>
                {config.configured === null
                  ? 'CHECKING...'
                  : config.configured
                    ? 'BREVO READY'
                    : 'API KEY MISSING'}
              </span>
              <span>{rows.length} ROWS</span>
            </div>
          </div>

          {config.configured === false && (
            <div
              style={{
                padding: '12px 14px',
                marginBottom: '16px',
                borderRadius: '10px',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                background: 'rgba(251, 191, 36, 0.08)',
                color: '#fde68a',
                fontSize: '12.5px',
              }}
            >
              Add <code>BREVO_API_KEY</code> and your verified <code>BREVO_SENDER_EMAIL</code> to <code>.env.local</code> (and Vercel Env Vars), then restart the server to send emails.
            </div>
          )}

          {/* Step 1: Upload Excel / CSV */}
          <div className="admin-add-user-card" style={{ marginBottom: '16px' }}>
            <div className="admin-reg-builder-head" style={{ paddingTop: 0, marginBottom: '12px' }}>
              <h2>1. UPLOAD EXCEL / CSV</h2>
              <label className="admin-save" style={{ cursor: 'pointer' }}>
                <FileSpreadsheet size={14} />
                <span>{fileName ? 'Replace File' : 'Choose .xlsx / .csv'}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleSheetUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {rows.length > 0 ? (
              <>
                <div className="admin-form-fields" style={{ marginBottom: '12px' }}>
                  <div className="admin-field">
                    <label>FILE</label>
                    <input value={`${fileName} (${rows.length} rows)`} readOnly />
                  </div>
                  <div className="admin-field">
                    <label>EMAIL COLUMN *</label>
                    <select value={emailCol} onChange={(e) => setEmailCol(e.target.value)}>
                      {columns.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="admin-field">
                    <label>NAME COLUMN (optional)</label>
                    <select value={nameCol} onChange={(e) => setNameCol(e.target.value)}>
                      <option value="">— None —</option>
                      {columns.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="admin-reg-table-wrap">
                  <table className="admin-reg-table">
                    <thead>
                      <tr>
                        {columns.map((c) => (
                          <th key={c}>{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0, 4).map((r, i) => (
                        <tr key={i}>
                          {columns.map((c) => (
                            <td key={c}>{String(r[c] ?? '')}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--admin-muted)' }}>
                Expected columns example: <code>Name</code>, <code>Email</code>, <code>Code</code> (any column name works as <code>{'{{column}}'}</code>).
              </p>
            )}
          </div>

          {/* Step 2: Compose */}
          <div className="admin-add-user-card" style={{ marginBottom: '16px' }}>
            <div className="admin-reg-builder-head" style={{ paddingTop: 0, marginBottom: '12px' }}>
              <h2>2. COMPOSE EMAIL</h2>
              <label className="admin-secondary-button" style={{ cursor: 'pointer' }}>
                <Paperclip size={13} />
                <span>{attachment ? attachment.name : 'Attach File (max 4 MB)'}</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={handleAttachmentUpload}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            {attachment && (
              <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--admin-text-soft)' }}>
                <span>Attached: <strong>{attachment.name}</strong> ({Math.round(attachment.size / 1024)} KB)</span>
                <button type="button" className="admin-icon-button danger" onClick={() => setAttachment(null)} title="Remove attachment">
                  <Trash2 size={13} />
                </button>
              </div>
            )}

            <div className="admin-form-fields">
              <div className="admin-field">
                <label>SENDER NAME</label>
                <input value={senderName} onChange={(e) => setSenderName(e.target.value)} />
              </div>
              <div className="admin-field">
                <label>VERIFIED SENDER EMAIL *</label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="your-verified@domain.com"
                />
              </div>
              <div className="admin-field admin-field-wide">
                <label>SUBJECT</label>
                <input value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>

              {columns.length > 0 && (
                <div className="admin-field admin-field-wide">
                  <label>CLICK TO INSERT PLACEHOLDER</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {columns.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className="admin-secondary-button"
                        onClick={() => insertPlaceholder(c)}
                      >
                        {`{{${c}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="admin-field admin-field-wide">
                <label>MESSAGE BODY</label>
                <textarea
                  ref={bodyRef}
                  className="admin-simple-textarea"
                  style={{ minHeight: '170px' }}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your message using {{name}}, {{code}}, etc..."
                />
              </div>
            </div>
          </div>

          {/* Step 3: Live Preview */}
          {rows.length > 0 && (
            <div className="admin-add-user-card" style={{ marginBottom: '16px' }}>
              <div className="admin-reg-builder-head" style={{ paddingTop: 0, marginBottom: '12px' }}>
                <h2>3. LIVE PREVIEW (ROW {previewIdx + 1} OF {rows.length})</h2>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="admin-icon-button"
                    disabled={previewIdx <= 0}
                    onClick={() => setPreviewIdx((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    className="admin-icon-button"
                    disabled={previewIdx >= rows.length - 1}
                    onClick={() => setPreviewIdx((p) => Math.min(rows.length - 1, p + 1))}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
              <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', display: 'grid', gap: '8px', fontSize: '12.5px' }}>
                <div><span style={{ color: 'var(--admin-muted)' }}>To:</span> <strong>{String(previewRow[emailCol] || '—')}</strong></div>
                <div><span style={{ color: 'var(--admin-muted)' }}>Subject:</span> <strong>{previewSubject}</strong></div>
                <div style={{ borderTop: '1px solid var(--admin-line)', paddingTop: '10px', whiteSpace: 'pre-wrap', color: 'var(--admin-text-soft)', lineHeight: 1.6 }}>
                  {previewBody}
                </div>
              </div>
            </div>
          )}

          {/* Progress & Send Bar */}
          <div className="admin-add-user-card">
            {progress.total > 0 && (
              <div style={{ marginBottom: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                  <span>Progress: {progress.done} / {progress.total} ({pct}%)</span>
                  <span>Sent: <strong>{progress.sent}</strong> · Failed: <strong>{progress.failed}</strong></span>
                </div>
                <div style={{ width: '100%', height: '8px', borderRadius: '999px', background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: '#ffffff', transition: 'width 0.2s ease' }} />
                </div>
              </div>
            )}

            {failures.length > 0 && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid rgba(248, 113, 113, 0.30)',
                  background: 'rgba(248, 113, 113, 0.08)',
                  color: '#fecaca',
                  fontSize: '12px',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                {failures.slice(0, 5).map((f, i) => (
                  <div key={i}>
                    <strong>{f.email}:</strong> {f.error}
                  </div>
                ))}
                {failures.length > 5 && (
                  <div style={{ opacity: 0.8 }}>+ {failures.length - 5} more (download Failed CSV)</div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--admin-muted)' }}>
                <Mail size={14} />
                <span>Sends personalized emails in batches of {BATCH_SIZE} via Brevo API.</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {failures.length > 0 && (
                  <button type="button" className="admin-secondary-button" onClick={downloadFailuresCsv}>
                    <Download size={13} /> Failed CSV ({failures.length})
                  </button>
                )}
                <button
                  type="button"
                  className="admin-save"
                  disabled={sending || rows.length === 0 || config.configured === false}
                  onClick={handleSendAll}
                >
                  {sending ? <span className="admin-button-spinner" /> : <Send size={14} />}
                  {sending ? `Sending ${progress.done}/${progress.total}...` : `Send ${rows.length || ''} Emails`}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
