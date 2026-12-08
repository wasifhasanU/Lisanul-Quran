/**
 * Emails a big gift — a certificate or a poster — to one address.
 *
 * It exists because an email provider's key must never be in a client app,
 * and never in this repository (CLAUDE.md). The learner app draws the picture
 * on the device and posts it here; this holds the key and hands the message
 * to the provider.
 *
 * **What it is given, and nothing else:** an address, a PNG, a subject, and
 * which language to write the covering line in. There is no account in this
 * app, so there is no identifier to send and none is accepted. Nothing is
 * written to the database: the address is used to address the message and is
 * then gone.
 *
 * **What it refuses:** anything that is not a small PNG, an address that is
 * not an address, and more than a few messages from one address in an hour.
 * A gift is something a learner asks for now and then; a stream of them is
 * somebody using this to send mail.
 *
 * Provider: Resend by default, because it sends an attachment in one JSON
 * request. Any provider would do — the only thing to change is `send()`.
 *
 * Environment (set with `supabase secrets set`, never in the repository):
 *   GIFT_EMAIL_API_KEY   the provider's key
 *   GIFT_EMAIL_FROM      the from address, e.g. "Lisanul Quran <gifts@…>"
 *   GIFT_EMAIL_ENDPOINT  optional; defaults to Resend's
 *
 * With no key set the function answers 503 and the app says, plainly, that
 * the gift cannot be sent right now and can be saved instead. An honest "not
 * now" is right; pretending to have sent something is not.
 */

const PROVIDER_ENDPOINT = Deno.env.get('GIFT_EMAIL_ENDPOINT') ?? 'https://api.resend.com/emails';

/** A certificate is well under this. Anything larger is not one of ours. */
const MAX_BYTES = 4 * 1024 * 1024;

/** How many a single address may ask for in an hour. */
const PER_HOUR = 5;

/** Seen addresses and when they asked, kept in memory only. */
const seen = new Map<string, number[]>();

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (request.method !== 'POST') return problem(405, 'Use POST.');

  const key = Deno.env.get('GIFT_EMAIL_API_KEY');
  const from = Deno.env.get('GIFT_EMAIL_FROM');
  if (!key || !from) {
    return problem(503, 'No email provider is configured for this project yet.');
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return problem(400, 'Send the gift as form data.');
  }

  const to = String(form.get('to') ?? '').trim();
  const kind = String(form.get('kind') ?? '').trim();
  const subject = String(form.get('subject') ?? '').trim();
  const language = String(form.get('language') ?? 'en').trim() === 'bn' ? 'bn' : 'en';
  const file = form.get('file');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return problem(400, 'That is not an address.');
  if (kind !== 'certificate' && kind !== 'poster') return problem(400, 'Unknown kind of gift.');
  if (!(file instanceof File)) return problem(400, 'The gift itself is missing.');
  if (file.type !== 'image/png') return problem(400, 'A gift is sent as a PNG.');
  if (file.size === 0 || file.size > MAX_BYTES) return problem(413, 'That picture is too large.');
  if (tooMany(to)) return problem(429, 'That address has had several already. Try later.');

  const bytes = new Uint8Array(await file.arrayBuffer());
  const sent = await send({
    key,
    from,
    to,
    subject: subject || (language === 'bn' ? 'আপনার উপহার' : 'Your gift'),
    html: body(kind, language),
    filename: file.name || 'gift.png',
    bytes,
  });

  if (!sent) return problem(502, 'The provider would not take it.');
  return new Response(JSON.stringify({ ok: true }), {
    headers: { ...CORS, 'content-type': 'application/json' },
  });
});

/** Hands the message to the provider. The one place a provider is named. */
async function send(message: {
  key: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  filename: string;
  bytes: Uint8Array;
}): Promise<boolean> {
  try {
    const response = await fetch(PROVIDER_ENDPOINT, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${message.key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        attachments: [{ filename: message.filename, content: base64(message.bytes) }],
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * The covering line.
 *
 * Short, and it asks for nothing: no link to click, no account to confirm, no
 * unsubscribe needed because nothing is ever sent again unasked.
 */
function body(kind: string, language: 'en' | 'bn'): string {
  const bn = language === 'bn';
  const what =
    kind === 'certificate'
      ? bn
        ? 'আপনার সনদ সংযুক্ত করা হলো।'
        : 'Your certificate is attached.'
      : bn
        ? 'আপনার পোস্টার সংযুক্ত করা হলো।'
        : 'Your poster is attached.';
  const note = bn
    ? 'এটি আপনি নিজে চেয়েছেন বলেই পাঠানো হয়েছে। আর কোনো মেইল পাঠানো হবে না।'
    : 'This was sent because you asked for it. Nothing else will be sent.';

  return `<div style="font-family:system-ui,sans-serif;line-height:1.6">
<p>${escapeHtml(what)}</p>
<p style="color:#6b7a72;font-size:13px">${escapeHtml(note)}</p>
<p style="color:#8a6a22">Lisanul Quran</p>
</div>`;
}

/** Whether this address has asked for too many in the last hour. */
function tooMany(to: string): boolean {
  const now = Date.now();
  const hourAgo = now - 60 * 60 * 1000;
  const recent = (seen.get(to) ?? []).filter((at) => at > hourAgo);
  if (recent.length >= PER_HOUR) {
    seen.set(to, recent);
    return true;
  }
  recent.push(now);
  seen.set(to, recent);
  // The map is in memory and short-lived; this keeps it from growing anyway.
  if (seen.size > 5_000) seen.clear();
  return false;
}

function base64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function problem(status: number, detail: string): Response {
  return new Response(JSON.stringify({ error: detail }), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  });
}
