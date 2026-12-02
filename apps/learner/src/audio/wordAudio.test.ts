import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import { cacheKey, forgetResolvedAudio, locationOf, resolveAudio } from './wordAudio.ts';
import { db, NEGATIVE_AUDIO_TTL_MS } from '../store/db.ts';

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

const reply = (body: Record<string, unknown>, ok = true) =>
  Promise.resolve({
    ok,
    json: () => Promise.resolve({ environment: 'production', ...body }),
  } as Response);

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

  it('remembers within a session that a word has no recording', async () => {
    const fetchMock = vi.fn(() => reply({ url: null, reason: 'not in this environment' }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await resolveAudio(word())).toEqual({ state: 'none' });
    expect(await resolveAudio(word())).toEqual({ state: 'none' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('re-asks the first silent word of a session, then trusts the rest', async () => {
    // A stored "no recording" is only true of the dataset that said so, and a
    // fresh session does not yet know which dataset is answering. One question
    // settles it; the words after that are answered from the device.
    const fetchMock = vi.fn(() => reply({ url: null }));
    vi.stubGlobal('fetch', fetchMock);
    await resolveAudio(word());

    forgetResolvedAudio();
    expect(await resolveAudio(word())).toEqual({ state: 'none' });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Now the environment is known, so the stored answer is believed.
    forgetResolvedAudio();
    await resolveAudio(word({ examples: [{ ...example, surah: 9, ayah: 1 }] }));
    expect(await resolveAudio(word())).toEqual({ state: 'none' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('ignores a "no recording" recorded by a different environment', async () => {
    // This is the pre-live to production switch: every word outside
    // Al-Fatihah and Al-Baqarah was stored as silent, and all of them have
    // audio now. None of those answers may survive the switch.
    vi.stubGlobal('fetch', vi.fn(() => reply({ url: null, environment: 'prelive' })));
    expect(await resolveAudio(word())).toEqual({ state: 'none' });

    forgetResolvedAudio();
    const afterSwitch = vi.fn(() =>
      reply({ url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3', environment: 'production' }),
    );
    vi.stubGlobal('fetch', afterSwitch);

    expect(await resolveAudio(word())).toEqual({
      state: 'available',
      url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3',
    });
  });

  it('asks past the browser cache when silence does not say where it came from', async () => {
    // An older version of the function let pre-live silence be cached for a
    // day. Such a reply carries no environment, and believing it would leave
    // a word mute that production has a recording for.
    const calls: RequestCache[] = [];
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      calls.push(init?.cache ?? 'default');
      return calls.length === 1
        ? Promise.resolve({
            ok: true,
            // No environment: this is the stale shape.
            json: () => Promise.resolve({ url: null, reason: 'not in this environment' }),
          } as Response)
        : reply({ url: 'https://audio.qurancdn.com/wbw/112_002_001.mp3' });
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await resolveAudio(word())).toEqual({
      state: 'available',
      url: 'https://audio.qurancdn.com/wbw/112_002_001.mp3',
    });
    expect(calls).toEqual(['default', 'reload']);
  });

  it('asks only once when the silence does say where it came from', async () => {
    const fetchMock = vi.fn(() => reply({ url: null, environment: 'production' }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await resolveAudio(word())).toEqual({ state: 'none' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('re-asks a silent word once the stored answer is a day old', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply({ url: null })));
    await resolveAudio(word());

    const stale = new Date(Date.now() - NEGATIVE_AUDIO_TTL_MS - 1000).toISOString();
    await db.audio.put({ key: '1:2:3', url: null, environment: 'production', cachedAt: stale });

    forgetResolvedAudio();
    // Learn the environment from another word, so only the age is in question.
    await resolveAudio(word({ examples: [{ ...example, surah: 9, ayah: 1 }] }));

    const now = vi.fn(() => reply({ url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3' }));
    vi.stubGlobal('fetch', now);
    expect(await resolveAudio(word())).toEqual({
      state: 'available',
      url: 'https://audio.qurancdn.com/wbw/001_002_003.mp3',
    });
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
