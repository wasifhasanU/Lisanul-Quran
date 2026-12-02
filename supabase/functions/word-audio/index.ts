/**
 * Where a single word's recitation can be heard.
 *
 * Quran Foundation's terms do not permit re-hosting their audio, so nothing is
 * ever written to our storage bucket. This function holds the client secret,
 * asks Quran Foundation for the word's audio path, and hands the learner app
 * back a URL on Quran Foundation's own CDN to stream from.
 *
 * Every URL and header below is from their documentation, not guessed:
 *
 *   Token          POST {auth}/oauth2/token, HTTP Basic client_id:client_secret,
 *                  grant_type=client_credentials, scope=content.quran.read
 *                  — docs/quickstart/manual-authentication
 *   Verse          GET {api}/content/api/v4/verses/by_key/{s}:{a}?words=true
 *                  with headers x-auth-token and x-client-id
 *                  — docs/content_apis_versioned/4.0.0/verses-by-verse-key
 *   Word audio     each word carries audio_url, a relative "wbw/..." path
 *                  — same page, the with_words_translation_tafsir_audio example
 *   CDN            "Resolve it against https://audio.qurancdn.com/ before
 *                  playing it in the browser" — docs/sdk/javascript/audio
 *
 * The token lasts an hour and is kept in memory between invocations while the
 * instance is warm, so a lesson does not ask for a new one per word.
 */

type Environment = 'prelive' | 'production';

const AUTH_BASE: Record<Environment, string> = {
  prelive: 'https://prelive-oauth2.quran.foundation',
  production: 'https://oauth2.quran.foundation',
};

const API_BASE: Record<Environment, string> = {
  prelive: 'https://apis-prelive.quran.foundation',
  production: 'https://apis.quran.foundation',
};

/** Word audio paths come back relative to this. */
const AUDIO_CDN = 'https://audio.qurancdn.com/';

/**
 * The granular scope a new backend client holds for the Verses endpoint.
 * The scopes are flat: content.quran.read does NOT imply content.audio.read.
 * The word's audio_url arrives inside the verse, so this is the one we need.
 * A client still holding the old umbrella scope sends `content` instead.
 */
const SCOPE = Deno.env.get('QF_SCOPE') ?? 'content.quran.read';

/** Renew a little early, so a token never expires mid-request. */
const EXPIRY_MARGIN_MS = 60_000;

interface CachedToken {
  value: string;
  expiresAt: number;
}

let cachedToken: CachedToken | null = null;

/** Exported for the tests; resets the warm-instance cache. */
export function forgetToken(): void {
  cachedToken = null;
}

function environment(): Environment {
  return Deno.env.get('QF_ENV') === 'production' ? 'production' : 'prelive';
}

function credentials(): { id: string; secret: string } {
  const id = Deno.env.get('QF_CLIENT_ID');
  const secret = Deno.env.get('QF_CLIENT_SECRET');
  if (!id || !secret) {
    throw new Error('QF_CLIENT_ID and QF_CLIENT_SECRET must be set as function secrets');
  }
  return { id, secret };
}

export async function getToken(now = Date.now()): Promise<string> {
  if (cachedToken && cachedToken.expiresAt - EXPIRY_MARGIN_MS > now) return cachedToken.value;

  const { id, secret } = credentials();
  const response = await fetch(`${AUTH_BASE[environment()]}/oauth2/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${btoa(`${id}:${secret}`)}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: SCOPE }),
  });

  if (!response.ok) {
    throw new Error(`token request failed: ${response.status} ${await response.text()}`);
  }

  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Error('token response carried no access_token');

  cachedToken = {
    value: body.access_token,
    // Their tokens last an hour; fall back to that if expires_in is absent.
    expiresAt: now + (body.expires_in ?? 3600) * 1000,
  };
  return cachedToken.value;
}

interface Word {
  position?: number;
  audio_url?: string | null;
  char_type_name?: string;
}

/**
 * The audio path for one word of one ayah.
 *
 * Returns null when the word has no recording rather than inventing a path:
 * an unexpected shape means no audio, and the app hides the play button.
 */
export function findWordAudio(words: readonly Word[], position: number): string | null {
  const word = words.find(
    (candidate) => candidate.position === position && candidate.char_type_name !== 'end',
  );
  const path = word?.audio_url;
  return typeof path === 'string' && path.length > 0 ? path : null;
}

/** Joins the relative path onto the CDN exactly once. */
export function toAudioUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return AUDIO_CDN + path.replace(/^\/+/, '');
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type',
  'access-control-allow-methods': 'GET, OPTIONS',
};

/**
 * A found URL may be cached hard; anything else may not.
 *
 * A word's audio URL never changes, so a day in the browser's cache costs
 * nothing. "This word has no recording" is a different kind of answer: it is
 * true only of the dataset that was answering. Caching it for a day meant that
 * after the switch from pre-live to production, browsers went on replaying the
 * pre-live silence for every word outside Al-Fatihah and Al-Baqarah — which is
 * exactly what happened, and what this distinction prevents.
 */
function json(body: { url?: string | null } & Record<string, unknown>, status = 200): Response {
  const cacheable = status === 200 && typeof body.url === 'string' && body.url.length > 0;
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS,
      'content-type': 'application/json',
      'cache-control': cacheable ? 'public, max-age=86400' : 'no-store',
    },
  });
}

function positiveInt(value: string | null): number | null {
  if (value === null) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 ? number : null;
}

export async function handle(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'GET') return json({ error: 'use GET' }, 405);

  const url = new URL(request.url);
  const surah = positiveInt(url.searchParams.get('surah'));
  const ayah = positiveInt(url.searchParams.get('ayah'));
  const position = positiveInt(url.searchParams.get('word'));

  if (surah === null || ayah === null || position === null || surah > 114) {
    return json({ error: 'surah, ayah and word must be positive integers' }, 400);
  }

  try {
    const token = await getToken();
    const { id } = credentials();
    const verseUrl =
      `${API_BASE[environment()]}/content/api/v4/verses/by_key/${surah}:${ayah}` + `?words=true`;

    const response = await fetch(verseUrl, {
      headers: { 'x-auth-token': token, 'x-client-id': id },
    });

    if (response.status === 404) {
      // On prelive only Al-Fatihah and Al-Baqarah exist, so this was the normal
      // answer for most words before production access. The environment goes
      // out with it, so a client can tell whose silence it is holding.
      return json({ url: null, reason: 'not in this environment', environment: environment() });
    }
    if (!response.ok) {
      return json({ url: null, reason: `upstream ${response.status}` }, 502);
    }

    const body = (await response.json()) as { verse?: { words?: Word[] } };
    const path = findWordAudio(body.verse?.words ?? [], position);

    return json({
      url: path ? toAudioUrl(path) : null,
      verse_key: `${surah}:${ayah}`,
      word: position,
      environment: environment(),
      // Shown on the Credits screen, as their terms require.
      attribution: 'Quran data provided by Quran Foundation.',
    });
  } catch (error) {
    return json({ url: null, reason: error instanceof Error ? error.message : 'failed' }, 500);
  }
}

Deno.serve(handle);
