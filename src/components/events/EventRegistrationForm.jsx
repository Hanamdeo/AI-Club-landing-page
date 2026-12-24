'use client';

import { useState } from 'react';
import { CheckCircle2, Loader2, UploadCloud } from 'lucide-react';
import { validateRegistrationAnswers } from '@/lib/supabase/registrations';

export default function EventRegistrationForm({
  eventSlug,
  title,
  description,
  fields = [],
  previewMode = false,
  onSuccess,
}) {
  const [answers, setAnswers] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [uploadingKey, setUploadingKey] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot anti-spam
  const [confirmation, setConfirmation] = useState(null);

  function setValue(key, val) {
    setAnswers((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function toggleCheckbox(key, option) {
    const current = Array.isArray(answers[key]) ? answers[key] : [];
    const next = current.includes(option)
      ? current.filter((item) => item !== option)
      : [...current, option];
    setValue(key, next);
  }

  async function handleFileUpload(fieldKey, file) {
    if (!file) return;
    if (previewMode) {
      setValue(fieldKey, `https://preview.local/${file.name}`);
      return;
    }
    setUploadingKey(fieldKey);
    setServerError('');
    try {
      const presignRes = await fetch(`/api/events/${encodeURIComponent(eventSlug)}/register/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fieldKey,
          filename: file.name,
          contentType: file.type,
          size: file.size,
        }),
      });
      const presign = await presignRes.json();
      if (!presignRes.ok) throw new Error(presign.error || 'Could not start upload.');

      const putRes = await fetch(presign.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error('File upload failed.');

      setValue(fieldKey, presign.publicUrl);
    } catch (err) {
      setFieldErrors((prev) => ({ ...prev, [fieldKey]: err.message || 'Upload failed.' }));
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    const validation = validateRegistrationAnswers(fields, answers);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setServerError('Please check the highlighted fields before submitting.');
      return;
    }

    if (previewMode) {
      setConfirmation({
        registrationNumber: 'AIC-PREVIEW-0001',
        fullName: validation.cleaned.full_name || 'Preview Participant',
        email: validation.cleaned.email || 'preview@example.com',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(eventSlug)}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: validation.cleaned, website }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        throw new Error(data.error || 'Registration failed.');
      }
      setConfirmation(data.registration);
      if (onSuccess) onSuccess(data.registration);
    } catch (err) {
      setServerError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-[#0C1014] p-7 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <p className="text-[11px] font-mono tracking-widest uppercase text-emerald-400">
            {previewMode ? 'Preview Submission Successful' : 'Registration Confirmed'}
          </p>
          <h3 className="text-2xl font-bold text-white">You&apos;re Registered!</h3>
          <p className="text-sm text-slate-300">
            Thanks, <strong className="text-white">{confirmation.fullName}</strong>. Save your registration ID below.
          </p>
        </div>
        <div className="inline-block px-5 py-3 rounded-xl bg-black/60 border border-white/15">
          <span className="block text-[10px] font-mono uppercase tracking-widest text-slate-400 mb-1">
            Registration ID
          </span>
          <span className="text-lg font-mono font-bold tracking-wider text-white">
            {confirmation.registrationNumber}
          </span>
        </div>
        {previewMode && (
          <div>
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setAnswers({});
              }}
              className="mt-2 px-4 py-2 rounded-lg border border-white/15 text-xs font-semibold text-white hover:bg-white/10 transition"
            >
              Reset preview
            </button>
          </div>
        )}
      </div>
    );
  }

  if (!fields.length) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#0C1014] p-6 text-center text-sm text-slate-400">
        No registration fields configured yet.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {(title || description) && (
        <div className="pb-4 border-b border-white/10">
          {title && <h2 className="text-xl font-bold text-white">{title}</h2>}
          {description && <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">{description}</p>}
        </div>
      )}

      {/* Hidden honeypot field */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      {fields.map((field) => {
        const key = field.fieldKey || field.field_key;
        const type = field.fieldType || field.field_type;
        const required = Boolean(field.isRequired ?? field.is_required);
        const options = Array.isArray(field.options) ? field.options : [];
        const err = fieldErrors[key];
        const value = answers[key];

        return (
          <div key={key} className="space-y-1.5">
            <label htmlFor={`reg-${key}`} className="block text-xs font-semibold tracking-wide text-slate-200">
              {field.label}
              {required && <span className="text-red-400 ml-1">*</span>}
            </label>

            {type === 'textarea' ? (
              <textarea
                id={`reg-${key}`}
                rows={4}
                value={value || ''}
                onChange={(e) => setValue(key, e.target.value)}
                placeholder={field.placeholder || ''}
                className="w-full rounded-xl border border-white/15 bg-[#07090A] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-white/45 transition"
              />
            ) : type === 'select' ? (
              <select
                id={`reg-${key}`}
                value={value || ''}
                onChange={(e) => setValue(key, e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#07090A] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/45 transition"
              >
                <option value="">{field.placeholder || `Select ${field.label}`}</option>
                {options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : type === 'radio' ? (
              <div className="grid gap-2 pt-1">
                {options.map((opt) => (
                  <label
                    key={opt}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border cursor-pointer text-sm transition ${
                      value === opt
                        ? 'border-white/45 bg-white/10 text-white'
                        : 'border-white/10 bg-[#07090A] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`reg-${key}`}
                      checked={value === opt}
                      onChange={() => setValue(key, opt)}
                      className="accent-white"
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            ) : type === 'checkbox' ? (
              <div className="grid gap-2 pt-1">
                {options.map((opt) => {
                  const checked = Array.isArray(value) && value.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border cursor-pointer text-sm transition ${
                        checked
                          ? 'border-white/45 bg-white/10 text-white'
                          : 'border-white/10 bg-[#07090A] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCheckbox(key, opt)}
                        className="accent-white"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            ) : type === 'file' ? (
              <div className="rounded-xl border border-dashed border-white/20 bg-[#07090A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-400 truncate">
                  {value ? (
                    <span className="text-emerald-400">File attached</span>
                  ) : (
                    <span>PDF, PNG, JPG, or WEBP (max 5 MB)</span>
                  )}
                </div>
                <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white cursor-pointer transition shrink-0">
                  {uploadingKey === key ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingKey === key ? 'Uploading...' : value ? 'Replace file' : 'Choose file'}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileUpload(key, e.target.files?.[0])}
                  />
                </label>
              </div>
            ) : (
              <input
                id={`reg-${key}`}
                type={type === 'phone' ? 'tel' : type}
                value={value || ''}
                onChange={(e) => setValue(key, e.target.value)}
                placeholder={field.placeholder || ''}
                className="w-full rounded-xl border border-white/15 bg-[#07090A] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-white/45 transition"
              />
            )}

            {err && <p className="text-xs text-red-400">{err}</p>}
          </div>
        );
      })}

      {serverError && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {serverError}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || Boolean(uploadingKey)}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-white text-black font-bold text-sm py-3 px-5 hover:bg-slate-200 disabled:opacity-50 transition cursor-pointer"
      >
        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
        {submitting ? 'Submitting registration...' : previewMode ? 'Test Preview Submit' : 'Complete Registration'}
      </button>
    </form>
  );
}
