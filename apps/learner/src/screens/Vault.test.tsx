import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { giftsFor, type Finished } from '../domain/gifts.ts';

/**
 * The vault, with one place walked.
 *
 * Word data is stubbed at the data layer, so this never touches the network;
 * the places come from the list built into the app, which is also what a
 * learner with no connection sees (CLAUDE.md rule 5).
 */

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => [],
  loadRegions: async () => [],
}));

// The content library is not what these tests are about, and a real call
// would wait on the network before falling back to an empty device.
vi.mock('../data/content.ts', () => ({
  loadStories: async () => [],
  loadChapters: async () => [],
  loadFeelings: async () => [],
  loadFeelingCards: async () => [],
  loadHeroes: async () => [],
}));

const { Vault } = await import('./Vault.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, saveSettings } = await import('../store/db.ts');

const finished: Finished = {
  lessonId: 'region-hira-lesson-7',
  lessonNumber: 7,
  words: [],
  region: 'hira',
  regionName: { en: 'Cave Hira', bn: 'হেরা গুহা' },
  leftTheRegion: true,
  perfect: false,
};

beforeEach(async () => {
  await Promise.all([db.gifts.clear(), db.settings.clear(), db.stats.clear()]);
  await saveSettings({ language: 'en', onboarded: true });
});

/** Opens the vault and waits until the learner's own language is in place. */
async function open() {
  render(
    <AppProvider>
      <Vault onBack={() => undefined} />
    </AppProvider>,
  );
  await screen.findByText('Gift Vault', {}, { timeout: 10_000 });
}

describe('the gift vault', () => {
  it('has a passport page for every place, waiting to be stamped', async () => {
    await open();
    expect(screen.getByTestId('stamp-hira')).toBeTruthy();
    expect(screen.getByTestId('stamp-sheba')).toBeTruthy();
    expect(screen.getByText('0 / 14')).toBeTruthy();
  });

  it('says plainly that nothing has been given yet', async () => {
    await open();
    expect(screen.getByText(/Finish a place on the path/)).toBeTruthy();
  });

  it('shows a gift that was given, and lets it be shared', async () => {
    const [souvenir] = giftsFor(finished, new Date('2026-12-08T09:00:00Z'));
    await db.gifts.put({ ...souvenir!, seen: false });

    const user = userEvent.setup();
    await open();

    const card = await screen.findByTestId('gift-souvenir-hira');
    expect(screen.getByText('1 / 14')).toBeTruthy();

    await user.click(card);
    expect(await screen.findByTestId('share-souvenir-hira')).toBeTruthy();
    expect(screen.getByText(/For walking the whole of Cave Hira/)).toBeTruthy();
  });

  it('stamps the passport where a place was finished', async () => {
    const [souvenir] = giftsFor(finished, new Date('2026-12-08T09:00:00Z'));
    await db.gifts.put({ ...souvenir!, seen: true });

    const user = userEvent.setup();
    await open();
    await screen.findByText('1 / 14');

    const stamp = screen.getByTestId('stamp-hira');
    expect(stamp.hasAttribute('disabled')).toBe(false);
    await user.click(stamp);
    expect(await screen.findByTestId('share-souvenir-hira')).toBeTruthy();
  });

  it('leaves a place not yet reached unopenable rather than teasing it', async () => {
    await open();
    const stamp = screen.getByTestId('stamp-thawr');
    expect(stamp.hasAttribute('disabled')).toBe(true);
  });
});
