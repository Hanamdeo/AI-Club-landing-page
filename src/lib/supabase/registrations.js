import { sanitizeSafeUrl } from './security';

export const REGISTRATION_FIELD_TYPES = [
  { value: 'text', label: 'Short Text' },
  { value: 'textarea', label: 'Long Text / Textarea' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone Number' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown / Select' },
  { value: 'radio', label: 'Radio Buttons' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'date', label: 'Date' },
  { value: 'url', label: 'URL' },
  { value: 'file', label: 'File Upload' },
];

export const ALLOWED_FIELD_TYPES = new Set(REGISTRATION_FIELD_TYPES.map((t) => t.value));
export const OPTIONS_FIELD_TYPES = new Set(['select', 'radio', 'checkbox']);
export const REGISTRATION_STATUSES = ['pending', 'verified', 'cancelled'];
export const ALLOWED_REG_STATUSES = new Set(REGISTRATION_STATUSES);

export const DEFAULT_REGISTRATION_FIELDS = [
  {
    field_key: 'full_name',
    label: 'Full Name',
    field_type: 'text',
    placeholder: 'Enter your full name',
    is_required: true,
    options: [],
    position: 0,
    validation_rules: { minLength: 2, maxLength: 120 },
  },
  {
    field_key: 'email',
    label: 'Email Address',
    field_type: 'email',
    placeholder: 'you@college.edu',
    is_required: true,
    options: [],
    position: 1,
    validation_rules: {},
  },
  {
    field_key: 'phone',
    label: 'Phone Number',
    field_type: 'phone',
    placeholder: '+91 98765 43210',
    is_required: true,
    options: [],
    position: 2,
    validation_rules: {},
  },
  {
    field_key: 'college_name',
    label: 'College Name',
    field_type: 'text',
    placeholder: 'Madhav Institute of Technology & Science',
    is_required: true,
    options: [],
    position: 3,
    validation_rules: { maxLength: 160 },
  },
  {
    field_key: 'course',
    label: 'Course / Branch',
    field_type: 'text',
    placeholder: 'e.g. B.Tech CSE / AI & DS',
    is_required: true,
    options: [],
    position: 4,
    validation_rules: { maxLength: 100 },
  },
  {
    field_key: 'academic_year',
    label: 'Academic Year',
    field_type: 'select',
    placeholder: 'Select your year',
    is_required: true,
    options: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate', 'Faculty / Other'],
    position: 5,
    validation_rules: {},
  },
];

export function toFieldKey(label, fallback = 'field') {
  const cleaned = String(label || fallback)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function sanitizeFieldConfig(rawFields = []) {
  if (!Array.isArray(rawFields)) return [];
  const usedKeys = new Set();

  return rawFields.map((f, idx) => {
    const label = String(f?.label || `Field ${idx + 1}`).trim().slice(0, 120);
    const rawType = String(f?.fieldType || f?.field_type || 'text').toLowerCase();
    const field_type = ALLOWED_FIELD_TYPES.has(rawType) ? rawType : 'text';

    let baseKey = toFieldKey(f?.fieldKey || f?.field_key || label, `field_${idx + 1}`);
    let field_key = baseKey;
    let suffix = 2;
    while (usedKeys.has(field_key)) {
      field_key = `${baseKey}_${suffix}`;
      suffix += 1;
    }
    usedKeys.add(field_key);

    const rawOptions = Array.isArray(f?.options) ? f.options : [];
    const options = OPTIONS_FIELD_TYPES.has(field_type)
      ? [...new Set(rawOptions.map((o) => String(o || '').trim()).filter(Boolean))].slice(0, 60)
      : [];

    return {
      field_key,
      label,
      field_type,
      placeholder: String(f?.placeholder || '').trim().slice(0, 160),
      is_required: Boolean(f?.isRequired ?? f?.is_required),
      options,
      position: idx,
      validation_rules:
        f?.validationRules && typeof f.validationRules === 'object'
          ? f.validationRules
          : f?.validation_rules && typeof f.validation_rules === 'object'
            ? f.validation_rules
            : {},
    };
  });
}

export function formatFieldFromDb(row) {
  return {
    id: row.id,
    fieldKey: row.field_key,
    label: row.label,
    fieldType: row.field_type,
    placeholder: row.placeholder || '',
    isRequired: Boolean(row.is_required),
    options: Array.isArray(row.options) ? row.options : [],
    position: typeof row.position === 'number' ? row.position : 0,
    validationRules: row.validation_rules || {},
  };
}

export function formatFormFromDb(formRow, fieldRows = []) {
  if (!formRow) return null;
  return {
    id: formRow.id,
    eventId: formRow.event_id,
    title: formRow.title || 'Event Registration',
    description: formRow.description || '',
    isPublished: Boolean(formRow.is_published),
    version: formRow.version || 1,
    fieldsSnapshot: Array.isArray(formRow.fields_snapshot) ? formRow.fields_snapshot : [],
    createdAt: formRow.created_at,
    updatedAt: formRow.updated_at,
    fields: [...fieldRows]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map(formatFieldFromDb),
  };
}

export function formatRegistrationFromDb(row) {
  return {
    id: row.id,
    eventId: row.event_id,
    formId: row.form_id,
    formVersion: row.form_version || 1,
    formSnapshot: Array.isArray(row.form_snapshot) ? row.form_snapshot : [],
    registrationNumber: row.registration_number,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || '',
    answers: row.answers || {},
    status: row.status || 'pending',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s()-]{6,20}$/;

/**
 * Validates user-submitted registration answers against the active form fields.
 * Used identically on both client and server.
 */
export function validateRegistrationAnswers(fields = [], answers = {}) {
  const errors = {};
  const cleaned = {};

  for (const field of fields) {
    const key = field.fieldKey || field.field_key;
    const type = field.fieldType || field.field_type;
    const required = Boolean(field.isRequired ?? field.is_required);
    const label = field.label || key;
    const raw = answers[key];

    if (type === 'checkbox') {
      const list = Array.isArray(raw) ? raw.map((v) => String(v).trim()).filter(Boolean) : [];
      if (required && list.length === 0) {
        errors[key] = `Please select at least one option for ${label}.`;
      } else {
        cleaned[key] = list;
      }
      continue;
    }

    const str = raw == null ? '' : String(raw).trim();
    if (!str) {
      if (required) errors[key] = `${label} is required.`;
      cleaned[key] = '';
      continue;
    }

    if (type === 'email' && !EMAIL_RE.test(str)) {
      errors[key] = 'Enter a valid email address.';
    } else if (type === 'phone' && !PHONE_RE.test(str)) {
      errors[key] = 'Enter a valid phone number.';
    } else if (type === 'number' && Number.isNaN(Number(str))) {
      errors[key] = `${label} must be a valid number.`;
    } else if (type === 'url') {
      const safe = sanitizeSafeUrl(str);
      if (!safe) {
        errors[key] = 'Enter a valid http(s) URL.';
      } else {
        cleaned[key] = safe;
        continue;
      }
    } else if ((type === 'select' || type === 'radio') && Array.isArray(field.options) && field.options.length > 0) {
      if (!field.options.includes(str)) {
        errors[key] = `Select a valid option for ${label}.`;
      }
    } else if (type === 'file') {
      const safe = sanitizeSafeUrl(str);
      if (!safe) {
        errors[key] = 'Uploaded file URL is invalid.';
      } else {
        cleaned[key] = safe;
        continue;
      }
    }

    cleaned[key] = str.slice(0, 4000);
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned,
  };
}

/**
 * Safely escapes a single CSV cell (also guards against CSV formula injection).
 */
export function csvEscape(value) {
  let str = Array.isArray(value) ? value.join('; ') : String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildRegistrationsCsv(registrations = [], fallbackFields = []) {
  const fieldMap = new Map();
  for (const f of fallbackFields) {
    const k = f.fieldKey || f.field_key;
    if (k && !fieldMap.has(k)) fieldMap.set(k, f.label || k);
  }
  for (const reg of registrations) {
    for (const f of reg.formSnapshot || []) {
      const k = f.fieldKey || f.field_key;
      if (k && !fieldMap.has(k)) fieldMap.set(k, f.label || k);
    }
    for (const k of Object.keys(reg.answers || {})) {
      if (!fieldMap.has(k)) fieldMap.set(k, k);
    }
  }

  const dynamicKeys = [...fieldMap.keys()].filter(
    (k) => !['full_name', 'email', 'phone'].includes(k)
  );

  const headers = [
    'Registration ID',
    'Full Name',
    'Email',
    'Phone',
    'Status',
    'Form Version',
    'Registered At',
    ...dynamicKeys.map((k) => fieldMap.get(k)),
  ];

  const rows = registrations.map((reg) => [
    reg.registrationNumber,
    reg.fullName,
    reg.email,
    reg.phone,
    reg.status,
    `v${reg.formVersion}`,
    reg.createdAt ? new Date(reg.createdAt).toISOString() : '',
    ...dynamicKeys.map((k) => reg.answers?.[k] ?? ''),
  ]);

  return [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
}
