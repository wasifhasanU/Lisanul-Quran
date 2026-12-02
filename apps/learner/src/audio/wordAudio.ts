import type { LearnerWord } from '../data/types.ts';
import { cacheAudioUrl, getCachedAudioUrl } from '../store/db.ts';

/**
 * Where a word's recitation lives.
 *
 * Quran Foundation's terms do not allow their audio to be re-hosted, so there
 * is nothing in our bucket and nothing to load from disk: the URL is resolved
 * by our `word-audio` edge function, which holds the API credentials, and the
 * file is streamed from Quran Foundation's CDN when the learner presses play.
 *
 * Two consequences follow, and both are deliberate:
 *
 *   - The URL is cached on the device, so a word asked for once is instant
 *     afterwards and a lesson does not re-ask on every card.
 *   - The audio itself still needs a connection. Playback is the one thing in
 *     this app that does not work offline, and rather than let it fail
 *     silently (CLAUDE.md rule 5) the button says so.
 */

export type AudioLookup =
  | { state: 'available'; url: string }
  | { state: 'none' }
  | { state: 'offline' };

/** Where a word's recitation is: its example ayah and the word's place in it. */
export interface WordLocation {
  surah: number;
  ayah: number;
  word: number;
}

/**
 * A word can only be heard where a source placed it in an ayah. Words whose
 * example has no word position cannot be looked up at all.
 */
export function locationOf(word: LearnerWord): WordLocation | null {
  const example = word.examples[0];
  if (!example || example.word_position === null) return null;
  return { surah: example.surah, ayah: example.ayah, word: example.word_position };
}

export function cacheKey(location: WordLocation): string {
  return `${location.surah}:${location.ayah}:${location.word}`;
}

/** Resolved URLs for this session, so a repeated card never waits. */
const inMemory = new Map<string, string | null>();

/**
 * Lookups still in the air.
 *
 * A word can be on screen in two places at once — the card and the exercise
 * behind it — and both mount before either answer arrives. Without this they
 * would each ask Quran Foundation the same question. Callers share the first
 * request instead.
 */
const inFlight = new Map<string, Promise<AudioLookup>>();

/**
 * The environment that last answered us, as the function reports it.
 *
 * Only used to notice that a stored "no recording" came from a different
 * dataset — pre-live holds two surahs, production holds all of them — so a
 * stale no is asked again instead of leaving a word permanently silent.
 */
let lastEnvironment: string | null = null;

/** Exported for tests. */
export function forgetResolvedAudio(): void {
  inMemory.clear();
  inFlight.clear();
  lastEnvironment = null;
}

function functionUrl(location: WordLocation): string {
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const params = new URLSearchParams({
    surah: String(location.surah),
    ayah: String(location.ayah),
    word: String(location.word),
  });
  return `${base ?? ''}/functions/v1/word-audio?${params.toString()}`;
}

/** Long enough to be worth waiting for, short enough not to stall a lesson. */
export const AUDIO_TIMEOUT_MS = 6_000;

export async function resolveAudio(word: LearnerWord): Promise<AudioLookup> {
  const location = locationOf(word);
  if (!location) return { state: 'none' };

  const key = cacheKey(location);

  const remembered = inMemory.get(key);
  if (remembered !== undefined) {
    return remembered ? { state: 'available', url: remembered } : { state: 'none' };
  }

  const stored = await getCachedAudioUrl(key, lastEnvironment);
  if (stored !== undefined) {
    inMemory.set(key, stored);
    return stored ? { state: 'available', url: stored } : { state: 'none' };
  }

  const existing = inFlight.get(key);
  if (existing) return existing;

  const request = lookUp(location, key).finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

async function ask(location: WordLocation, cache?: RequestCache): Promise<Response> {
  return fetch(functionUrl(location), {
    headers: { apikey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string) ?? '' },
    signal: AbortSignal.timeout(AUDIO_TIMEOUT_MS),
    ...(cache ? { cache } : {}),
  });
}

async function lookUp(location: WordLocation, key: string): Promise<AudioLookup> {
  try {
    let response = await ask(location);
    if (!response.ok) return { state: 'offline' };

    let body = (await response.json()) as { url?: string | null; environment?: string };

    // A silent answer that does not say which environment it came from was
    // written to the browser's cache by an older version of the function,
    // before pre-live silence was made uncacheable. It may be a day out of
    // date and wrong about every word outside the two pre-live surahs, so it
    // is asked again, past the cache, once.
    if (!body.url && typeof body.environment !== 'string') {
      response = await ask(location, 'reload');
      if (response.ok) body = (await response.json()) as typeof body;
    }

    const url = typeof body.url === 'string' && body.url.length > 0 ? body.url : null;
    const environment = typeof body.environment === 'string' ? body.environment : null;
    if (environment) lastEnvironment = environment;

    // A definite answer is worth remembering, including "this word has none":
    // asking again every time would be a request per card for nothing.
    inMemory.set(key, url);
    await cacheAudioUrl(key, url, environment);

    return url ? { state: 'available', url } : { state: 'none' };
  } catch {
    // No network, or the lookup timed out. Not the same as "no recording".
    return { state: 'offline' };
  }
}
