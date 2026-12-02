import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import { cacheKey, forgetResolvedAudio, locationOf, resolveAudio } from './wordAudio.ts';
import { db } from '../store/db.ts';

/**
 * Resolving where a word's recitation lives.
 *
 * The thing worth protecting here is that a lookup happens once. A lesson
 * shows the same word on a card, in a quiz and in a flashcard, and asking
 * Quran Foundation three times for an answer that cannot change would be rude
 * to them and slow for the learner.
 */

const example = {
  id: 'ex-1',
  word_id: 'w-1',
  surah: 1,
  ayah: 2,
  word_position: 3,
  arabic_text: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ',
  translation_bn: null,
  translation_en: null,
  translation_source: null,
  created_at: '2026-12-02T00:00:00.000Z',
  updated_at: '2026-12-02T00:00:00.000Z',
};

const word = (overrides: Partial<LearnerWord> = {}): LearnerWord => ({
  ...FIXTURE_WORDS[0]!,
  examples: [example],
  ...overrides,
});

const reply = (body: unknown, ok = true) =>
  Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

beforeEach(async () => {
  forgetResolvedAudio();
  await db.audio.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('where a word is', () => {
  it('reads the location from the example ayah', () => {
    expect(locationOf(word())).toEqual({ surah: 1, ayah: 2, word: 3 });
  });

  it('has no location when no source placed the word in an ayah', () => {
    expect(locationOf(word({ examples: [] }))).toBeNull();
    expect(locationOf(word({ examples: [{ ...example, word_position: null }] }))).toBeNull();
  });

  it('keys the cache by the location, not the word row', () => {
    // Two rows for the same place are the same recording.
    expect(cacheKey({ surah: 1, ayah: 2, word: 3 })).toBe('1:2:3');
  });
});

describe('resolving the audio', () => {
  it('returns the URL the function gave', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3' })),
    );

    expect(await resolveAudio(word())).toEqual({
      state: 'available',
      url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3',
    });
  });

  it('asks once, however many times the word is shown', async () => {
    const fetchMock = vi.fn(() => reply({ url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3' }));
    vi.stubGlobal('fetch', fetchMock);

    await resolveAudio(word());
    await resolveAudio(word({ id: 'a-different-row' }));
    await resolveAudio(word());

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks once when two cards ask at the same moment', async () => {
    // The word card and the exercise behind it both mount before either
    // answer lands; they must share one request, not make two.
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const both = Promise.all([resolveAudio(word()), resolveAudio(word())]);
    // Both calls read the device cache first, so wait for the request itself.
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    resolveFetch!({
      ok: true,
      json: () => Promise.resolve({ url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3' }),
    } as Response);

    const [first, second] = await both;
    expect(first).toEqual(second);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('remembers across a reload, so a second session does not ask again', async () => {
    const first = vi.fn(() => reply({ url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3' }));
    vi.stubGlobal('fetch', first);
    await resolveAudio(word());

    // A new session: memory is gone, the device's cache is not.
    forgetResolvedAudio();
    const second = vi.fn(() => reply({ url: 'should not be asked' }));
    vi.stubGlobal('fetch', second);

    expect(await resolveAudio(word())).toEqual({
      state: 'available',
      url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3',
    });
    expect(second).not.toHaveBeenCalled();
  });

  it('remembers that a word has no recording, and does not keep asking', async () => {
    const fetchMock = vi.fn(() => reply({ url: null, reason: 'not in this environment' }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await resolveAudio(word())).toEqual({ state: 'none' });
    forgetResolvedAudio();
    expect(await resolveAudio(word())).toEqual({ state: 'none' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says offline rather than "no recording" when the lookup fails', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network down'))));
    expect(await resolveAudio(word())).toEqual({ state: 'offline' });
  });

  it('does not remember a failure — the word may well have audio tomorrow', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network down'))));
    await resolveAudio(word());
    expect(await db.audio.count()).toBe(0);

    vi.stubGlobal('fetch', vi.fn(() => reply({ url: 'https://audio.qurancdn.com/wbw/x.mp3' })));
    expect(await resolveAudio(word())).toEqual({
      state: 'available',
      url: 'https://audio.qurancdn.com/wbw/x.mp3',
    });
  });

  it('treats an upstream error as offline, not as silence', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply({ url: null }, false)));
    expect(await resolveAudio(word())).toEqual({ state: 'offline' });
  });

  it('never asks for a word no source placed in an ayah', async () => {
    const fetchMock = vi.fn(() => reply({ url: null }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await resolveAudio(word({ examples: [] }))).toEqual({ state: 'none' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
