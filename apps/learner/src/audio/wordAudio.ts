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

/** Exported for tests. */
export function forgetResolvedAudio(): void {
  inMemory.clear();
  inFlight.clear();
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

  const stored = await getCachedAudioUrl(key);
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

async function lookUp(location: WordLocation, key: string): Promise<AudioLookup> {
  try {
    const response = await fetch(functionUrl(location), {
      headers: { apikey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string) ?? '' },
      signal: AbortSignal.timeout(AUDIO_TIMEOUT_MS),
    });
    if (!response.ok) return { state: 'offline' };

    const body = (await response.json()) as { url?: string | null };
    const url = typeof body.url === 'string' && body.url.length > 0 ? body.url : null;

    // A definite answer is worth remembering, including "this word has none":
    // asking again every time would be a request per card for nothing.
    inMemory.set(key, url);
    await cacheAudioUrl(key, url);

    return url ? { state: 'available', url } : { state: 'none' };
  } catch {
    // No network, or the lookup timed out. Not the same as "no recording".
    return { state: 'offline' };
  }
}
