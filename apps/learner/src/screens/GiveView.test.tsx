import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { Gift } from '../domain/gifts.ts';

/**
 * Giving a gift away (spec 3.3).
 *
 * The two rules worth holding in place: the name written on the card goes on
 * the card and is never stored, and giving unlocks nothing — the app only
 * records that the gift went.
 *
 * The Arabic is Al-Ikhlas 112:1, a fixture so the card has something real on
 * it; nothing here writes or alters Quranic text (CLAUDE.md rule 1).
 */
const AYAH = 'قُلْ هُوَ ٱللَّهُ أَحَدٌ';

const gift: Gift = {
  id: 'to-give-hira',
  kind: 'to-give',
  earnedAt: '2026-12-09T09:00:00.000Z',
  lessonNumber: 10,
  wordIds: [],
  ayah: { surah: 112, ayah: 1, text: AYAH },
  because: { en: 'Something to give away.', bn: 'কাউকে দেওয়ার মতো কিছু।' },
};

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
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

/** Nothing in a test may reach a real share sheet. */
const shared = vi.fn();
let outcome: 'shared' | 'cancelled' | 'unavailable' = 'shared';
vi.mock('../share/share.ts', () => ({
  shareCard: async (_image: Blob | null, text: string, filename: string) => {
    shared({ text, filename });
    return outcome;
  },
}));

const { GiveView } = await import('./GiveView.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, keepGifts, saveSettings } = await import('../store/db.ts');

beforeEach(async () => {
  shared.mockClear();
  outcome = 'shared';
  await Promise.all([db.gifts.clear(), db.settings.clear(), db.stats.clear()]);
  await saveSettings({ language: 'en', onboarded: true });
  await keepGifts([gift]);
});

async function open() {
  render(
    <AppProvider>
      <GiveView gift={gift} words={[]} onBack={() => undefined} />
    </AppProvider>,
  );
  await screen.findByText('Give it to someone', {}, { timeout: 10_000 });
}

describe('a gift to give', () => {
  it('writes the name onto the card as it is typed', async () => {
    const user = userEvent.setup({ delay: null });
    await open();

    expect(screen.queryByTestId('card-dedication')).toBeNull();
    await user.type(screen.getByTestId('dedication'), 'Amma');

    expect((await screen.findByTestId('card-dedication')).textContent).toBe('For Amma');
  });

  it('sends the name with the card, and keeps no note of it', async () => {
    const user = userEvent.setup({ delay: null });
    await open();

    await user.type(screen.getByTestId('dedication'), 'Amma');
    await user.click(screen.getByTestId('give-gift'));
    await screen.findByTestId('give-said');

    expect(shared).toHaveBeenCalledTimes(1);
    const sent = shared.mock.calls[0]![0] as { text: string; filename: string };
    expect(sent.text).toContain('For Amma');
    expect(sent.filename).toBe('to-give-hira.png');

    // Given, and nothing about who it went to.
    const kept = await db.gifts.get('to-give-hira');
    expect(kept?.givenAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(JSON.stringify(kept)).not.toContain('Amma');
  });

  it('goes unaddressed where no name was written', async () => {
    const user = userEvent.setup({ delay: null });
    await open();

    await user.click(screen.getByTestId('give-gift'));
    await screen.findByTestId('give-said');

    expect((shared.mock.calls[0]![0] as { text: string }).text.startsWith(AYAH)).toBe(true);
  });

  it('records nothing when the share sheet was closed again', async () => {
    outcome = 'cancelled';
    const user = userEvent.setup({ delay: null });
    await open();

    await user.click(screen.getByTestId('give-gift'));

    await waitFor(async () => expect((await db.gifts.get('to-give-hira'))?.givenAt).toBeFalsy());
    expect(screen.queryByTestId('give-said')).toBeNull();
  });

  it('says plainly when the device cannot do it at all', async () => {
    outcome = 'unavailable';
    const user = userEvent.setup({ delay: null });
    await open();

    await user.click(screen.getByTestId('give-gift'));

    expect((await screen.findByTestId('give-said')).textContent).toBe(
      'This device cannot do that.',
    );
    expect((await db.gifts.get('to-give-hira'))?.givenAt).toBeFalsy();
  });

  it('can be given again, and says it has been given before', async () => {
    await db.gifts.update('to-give-hira', { givenAt: '2026-12-09T10:00:00.000Z' });
    await open();

    expect(await screen.findByTestId('already-given')).toBeTruthy();
    expect(screen.getByTestId('give-gift')).toBeTruthy();
  });
});
