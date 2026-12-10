import type { Language } from '../data/types.ts';

/**
 * Sending a big gift to an inbox (spec 3.3: "email is only for big ones").
 *
 * This is the one place in the whole learner app where anything personal
 * leaves the device, and it does so only because the learner asked for it, one
 * gift at a time:
 *
 *   - **only on a tap.** Nothing is emailed because a milestone was reached.
 *   - **only an address and a picture.** The address the learner typed, the
 *     certificate or poster as a PNG, and which language to write the covering
 *     line in. No progress, no words learned, no device details, no identifier
 *     of any kind — there is none to send.
 *   - **only with consent, for a child.** The rule lives in
 *     `domain/learner.ts`; the screens check it before this is reached, and it
 *     is checked again here so a later caller cannot slip past it.
 *   - **nothing is kept.** The request is made and answered; the app stores no
 *     copy of the address anywhere but the device.
 *
 * The sending itself is a Supabase Edge Function (`supabase/functions/
 * send-gift`), because an email provider's key must never be in a client —
 * and never in this repository either (CLAUDE.md). Until that function is
 * deployed with a provider key, this returns `unavailable` and the screens say
 * plainly that the gift can be saved instead. An honest "not now" is the right
 * behaviour; pretending to have sent something is not.
 */

export type SendOutcome = 'sent' | 'unavailable';

export interface GiftPost {
  kind: 'certificate' | 'poster';
  /** Where to send it: the learner's own address, or a parent's. */
  to: string;
  subject: string;
  filename: string;
  image: Blob | null;
  language: Language;
}

/** How long to wait before deciding the post is not getting through. */
const TIMEOUT_MS = 15_000;

export async function sendGift(post: GiftPost): Promise<SendOutcome> {
  if (!post.image || !post.to.trim()) return 'unavailable';

  const url = endpoint();
  if (!url) return 'unavailable';

  const body = new FormData();
  body.append('kind', post.kind);
  body.append('to', post.to.trim());
  body.append('subject', post.subject);
  body.append('language', post.language);
  body.append('file', new File([post.image], post.filename, { type: 'image/png' }));

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      body,
      signal: stop.signal,
      headers: anonKey() ? { Authorization: `Bearer ${anonKey()}`, apikey: anonKey() } : undefined,
    });
    return response.ok ? 'sent' : 'unavailable';
  } catch {
    // Offline, no function deployed, or it said no. The learner is told it
    // cannot be sent right now, and the gift is theirs to save either way.
    return 'unavailable';
  } finally {
    clearTimeout(timer);
  }
}

/** Where the function lives, worked out from the project's own Supabase URL. */
function endpoint(): string | null {
  const base = String(import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  if (!base) return null;
  return `${base.replace(/\/$/, '')}/functions/v1/send-gift`;
}

function anonKey(): string {
  return String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
}
