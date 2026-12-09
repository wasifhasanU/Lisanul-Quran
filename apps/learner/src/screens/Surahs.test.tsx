import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Surah } from '@lisanul/shared';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import type * as SurahsDomain from '../domain/surahs.ts';

/**
 * The surahs lighting up.
 *
 * What is held in place: the sentence the screen exists for names the right
 * surah, a surah nobody has touched still appears, and a word whose
 * occurrences have never been counted is reported rather than guessed at.
 *
 * The counts here are invented figures for two surahs, not the real file: this
 * tests the screen, and the real file is checked where it is generated.
 */

const word = (id: string, key: string | null): LearnerWord => ({
  ...FIXTURE_WORDS[0]!,
  examples: [],
  id,
  arabic: FIXTURE_WORDS[0]!.arabic,
  sources: key === null ? {} : { import_key: `seed-v1:${key}` },
});

const WORDS = [word('one', 'lemma:a:N'), word('two', 'lemma:b:N'), word('three', null)];

const SURAHS: Surah[] = [
  {
    number: 1,
    name_arabic: 'ا',
    name_latin: 'Al-Fātiĥah',
    name_simple: 'Al-Fatihah',
    name_bn: 'আল-ফাতিহা',
    sources: {},
    created_at: '',
    updated_at: '',
  },
  {
    number: 67,
    name_arabic: 'ا',
    name_latin: 'Al-Mulk',
    name_simple: 'Al-Mulk',
    name_bn: null,
    sources: {},
    created_at: '',
    updated_at: '',
  },
];

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => SURAHS,
  loadRegions: async () => [],
}));

vi.mock('../data/content.ts', () => ({
  loadStories: async () => [],
  loadChapters: async () => [],
  loadFeelings: async () => [],
  loadFeelingCards: async () => [],
  loadHeroes: async () => [],
}));

/** Two surahs and two items, instead of the quarter-megabyte real file. */
vi.mock('../domain/surahs.ts', async (importOriginal) => {
  const real = await importOriginal<typeof SurahsDomain>();
  const counts = real.parseSurahCounts(
    ['S\t1\t10', 'S\t67\t100', 'W\tlemma:a:N\t1:4,67:20', 'W\tlemma:b:N\t67:30'].join('\n'),
  );
  return { ...real, loadSurahCounts: async () => counts };
});

const { Surahs } = await import('./Surahs.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, newProgress, saveSettings } = await import('../store/db.ts');

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.progress.clear(), db.stats.clear()]);
  await saveSettings({ language: 'en', onboarded: true });
});

async function open() {
  render(
    <AppProvider>
      <Surahs onBack={() => undefined} />
    </AppProvider>,
  );
  await screen.findByText('Surah by surah', {}, { timeout: 10_000 });
}

describe('the surahs lighting up', () => {
  it('says nothing is lit before anything is learned', async () => {
    await open();
    expect(await screen.findByTestId('surahs-empty')).toBeTruthy();
    expect(screen.queryByTestId('brightest')).toBeNull();
  });

  it('names the surah the most of which is understood', async () => {
    await db.progress.put(newProgress('one', new Date()));
    await db.progress.put(newProgress('two', new Date()));
    await open();
    // 50 of Al-Mulk's 100 segments against 4 of Al-Fatihah's 10.
    expect((await screen.findByTestId('brightest')).textContent).toBe(
      'You now understand 50% of the words in Al-Mulk.',
    );
  });

  it('lists a surah nobody has touched yet, at nothing', async () => {
    await db.progress.put(newProgress('two', new Date()));
    await open();
    const list = await screen.findByTestId('surah-list');
    expect(list.textContent).toContain('Al-Fatihah');
    expect(list.textContent).toContain('0%');
  });

  it('reports a word whose occurrences have never been counted', async () => {
    await db.progress.put(newProgress('three', new Date()));
    await open();
    expect((await screen.findByTestId('surahs-unknown')).textContent).toContain(
      '1 word you have met has no occurrence counts yet',
    );
  });

  it('uses the Bangla name of a surah where an expert has written one', async () => {
    await saveSettings({ language: 'bn' });
    await db.progress.put(newProgress('one', new Date()));
    render(
      <AppProvider>
        <Surahs onBack={() => undefined} />
      </AppProvider>,
    );
    await screen.findByText('সূরা ধরে ধরে', {}, { timeout: 10_000 });
    const list = await screen.findByTestId('surah-list');
    expect(list.textContent).toContain('আল-ফাতিহা');
    // No Bangla name for Al-Mulk, so the Latin one stands rather than an
    // invented transliteration.
    expect(list.textContent).toContain('Al-Mulk');
  });
});
