import { requireSupabaseAdmin } from '@/lib/supabase/server';
import { hasPermission } from '@/lib/supabase/permissions';
import { adminJson, verifySameOrigin } from '@/lib/supabase/security';

export const dynamic = 'force-dynamic';

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const MAX_BATCH_SIZE = 50;
const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024; // 4 MB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function interpolateTemplate(template, row = {}, htmlEscape = false) {
  const normalized = {};
  Object.entries(row).forEach(([k, v]) => {
    normalized[String(k).trim().toLowerCase()] = v == null ? '' : String(v).trim();
  });

  return String(template ?? '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, rawKey) => {
    const key = String(rawKey).trim().toLowerCase();
    const val = normalized[key] ?? '';
    return htmlEscape ? escapeHtml(val) : val;
  });
}

function buildHtmlEmail(renderedBody) {
  const safeParagraphs = String(renderedBody || '')
    .split(/\r?\n\r?\n/)
    .map((block) => `<p style="margin:0 0 14px;line-height:1.65;color:#111827;">${block.replace(/\r?\n/g, '<br/>')}</p>`)
    .join('');

  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:#f3f4f6;font-family:Inter,Arial,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;">
      <div style="padding:18px 24px;background:#05070b;color:#ffffff;">
        <div style="font-size:15px;font-weight:700;letter-spacing:0.06em;">AI CLUB · MITS GWALIOR</div>
      </div>
      <div style="padding:24px;font-size:14px;">
        ${safeParagraphs}
      </div>
      <div style="padding:14px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;">
        Sent via AI Club Mail Dispatch · Madhav Institute of Technology &amp; Science, Gwalior
      </div>
    </div>
  </body>
</html>`;
}

export async function GET() {
  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  const allowed =
    auth.adminRecord.role === 'superadmin' ||
    auth.adminRecord.role === 'admin' ||
    hasPermission(auth.adminRecord, 'can_manage_users');
  if (!allowed) {
    return adminJson({ error: 'Forbidden' }, { status: 403 });
  }

  return adminJson({
    configured: Boolean(process.env.BREVO_API_KEY),
    defaultSenderEmail: process.env.BREVO_SENDER_EMAIL || 'aiclub@mitsgwalior.in',
    defaultSenderName: process.env.BREVO_SENDER_NAME || 'AI Club MITS Gwalior',
  });
}

export async function POST(request) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return adminJson({ error: originCheck.reason }, { status: 403 });
  }

  const auth = await requireSupabaseAdmin();
  if (!auth.ok) {
    return adminJson({ error: auth.reason || 'Unauthorized' }, { status: auth.status || 401 });
  }
  const allowed =
    auth.adminRecord.role === 'superadmin' ||
    auth.adminRecord.role === 'admin' ||
    hasPermission(auth.adminRecord, 'can_manage_users');
  if (!allowed) {
    return adminJson({ error: 'Only admins can send bulk emails.' }, { status: 403 });
  }

  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    return adminJson(
      { error: 'BREVO_API_KEY is missing in your server environment (.env.local / Vercel).' },
      { status: 500 }
    );
  }

  const payload = await request.json().catch(() => null);
  if (!payload) {
    return adminJson({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const senderEmail = String(payload.senderEmail || process.env.BREVO_SENDER_EMAIL || '').trim();
  const senderName = String(payload.senderName || process.env.BREVO_SENDER_NAME || 'AI Club MITS Gwalior').trim();
  const subjectTemplate = String(payload.subject || '').trim();
  const bodyTemplate = String(payload.body || '').trim();
  const recipients = Array.isArray(payload.recipients) ? payload.recipients : [];

  if (!EMAIL_RE.test(senderEmail)) {
    return adminJson({ error: 'Please provide a valid verified sender email.' }, { status: 400 });
  }
  if (!subjectTemplate || !bodyTemplate) {
    return adminJson({ error: 'Subject and message body are required.' }, { status: 400 });
  }
  if (recipients.length === 0) {
    return adminJson({ error: 'No recipients provided in batch.' }, { status: 400 });
  }
  if (recipients.length > MAX_BATCH_SIZE) {
    return adminJson({ error: `Max ${MAX_BATCH_SIZE} recipients per batch.` }, { status: 400 });
  }

  let brevoAttachment = null;
  if (payload.attachment?.name && payload.attachment?.content) {
    const base64 = String(payload.attachment.content);
    const approxBytes = Math.floor((base64.length * 3) / 4);
    if (approxBytes > MAX_ATTACHMENT_BYTES) {
      return adminJson({ error: 'Attachment must be 4 MB or smaller.' }, { status: 400 });
    }
    brevoAttachment = [
      {
        name: String(payload.attachment.name).replace(/[^\w.\- ()]/g, '_').slice(0, 120),
        content: base64,
      },
    ];
  }

  let sent = 0;
  let failed = 0;
  const results = [];

  for (const item of recipients) {
    const email = String(item?.email || '').trim().toLowerCase();
    const row = item?.row && typeof item.row === 'object' ? item.row : {};
    const name = String(item?.name || '').trim();

    if (!EMAIL_RE.test(email)) {
      failed += 1;
      results.push({ email: email || '(blank)', ok: false, error: 'Invalid email address' });
      continue;
    }

    const renderedSubject = interpolateTemplate(subjectTemplate, { ...row, email, name }, false);
    const renderedText = interpolateTemplate(bodyTemplate, { ...row, email, name }, false);
    const renderedHtmlBody = interpolateTemplate(bodyTemplate, { ...row, email, name }, true);

    const brevoBody = {
      sender: { name: senderName, email: senderEmail },
      to: [{ email, ...(name ? { name } : {}) }],
      subject: renderedSubject,
      textContent: renderedText,
      htmlContent: buildHtmlEmail(renderedHtmlBody),
      ...(brevoAttachment ? { attachment: brevoAttachment } : {}),
    };

    try {
      const res = await fetch(BREVO_ENDPOINT, {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(brevoBody),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        failed += 1;
        results.push({
          email,
          ok: false,
          error: errData?.message || `Brevo HTTP ${res.status}`,
        });
      } else {
        sent += 1;
        results.push({ email, ok: true });
      }
    } catch (err) {
      failed += 1;
      results.push({ email, ok: false, error: err?.message || 'Network error' });
    }
  }

  return adminJson({ ok: true, sent, failed, results });
}
