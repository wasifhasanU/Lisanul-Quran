import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';

/**
 * The root book.
 *
 * The thing to hold in place is that a word not yet taught is a slot and not a
 * preview: its Arabic and its meaning stay off the page until the course
 * teaches it.
 *
 * The three roots below are test strings in Arabic letters, not vocabulary.
 */

const word = (id: string, root: string | null, order: number, arabic: string): LearnerWord => ({
  ...FIXTURE_WORDS[0]!,
  examples: [],
  id,
  root,
  sort_order: order,
  arabic,
  meaning_en: `meaning of ${id}`,
  meaning_bn: `অর্থ ${id}`,
});

const WORDS = [
  word('first', 'كتب', 1, 'ألف'),
  word('second', 'كتب', 2, 'باء'),
  word('third', 'قلم', 3, 'تاء'),
  word('rootless', null, 4, 'ثاء'),
];

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => [],
  loadRegions: async () => [],
}));

vi.mock('../data/content.ts', () => ({
  loadStories: async () => [],
  loadChapters: async () => [],
  loadFeelings: async () => [],
  loadFeelingCards: async () => [],
  loadHeroes: async () => [],
}));

const { Roots } = await import('./Roots.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, newProgress, saveSettings } = await import('../store/db.ts');

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.progress.clear(), db.stats.clear()]);
  await saveSettings({ language: 'en', onboarded: true });
});

async function open() {
  render(
    <AppProvider>
      <Roots onBack={() => undefined} />
    </AppProvider>,
  );
  await screen.findByText('Root book', {}, { timeout: 10_000 });
}

describe('the root book', () => {
  it('is empty, and says so, before anything is learned', async () => {
    await open();
    expect(await screen.findByTestId('roots-empty')).toBeTruthy();
    expect(screen.queryByTestId('root-كتب')).toBeNull();
  });

  it('opens the page of a family once one of it has been met', async () => {
    await db.progress.put(newProgress('first', new Date()));
    await open();
    const page = await screen.findByTestId('root-كتب');
    expect(page.textContent).toContain('1 of 2');
    expect(page.textContent).toContain('ألف');
  });

  it('leaves a word not yet taught as a slot, showing nothing of it', async () => {
    await db.progress.put(newProgress('first', new Date()));
    await open();
    const page = await screen.findByTestId('root-كتب');
    expect(page.textContent).not.toContain('باء');
    expect(page.textContent).not.toContain('meaning of second');
    expect(screen.getAllByTestId('root-slot')).toHaveLength(1);
  });

  it('counts the families still waiting without naming any of them', async () => {
    await db.progress.put(newProgress('first', new Date()));
    await open();
    expect((await screen.findByTestId('roots-waiting')).textContent).toContain(
      '1 more family is waiting',
    );
    expect(screen.queryByTestId('root-قلم')).toBeNull();
  });

  it('says when a word met has no root from any source', async () => {
    await db.progress.put(newProgress('rootless', new Date()));
    await open();
    expect((await screen.findByTestId('roots-rootless')).textContent).toContain(
      'no root recorded by any source yet',
    );
  });
});
