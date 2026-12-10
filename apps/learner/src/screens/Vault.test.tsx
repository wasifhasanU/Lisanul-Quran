import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { giftsFor, type Finished } from '../domain/gifts.ts';
import { NO_DETAILS } from '../domain/learner.ts';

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

/** The vault must not post anywhere, however many buttons are pressed. */
vi.mock('../share/post.ts', () => ({
  sendGift: async () => 'sent' as const,
}));

const { Vault } = await import('./Vault.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, saveSettings } = await import('../store/db.ts');

const finished: Finished = {
  lessonId: 'lesson-10',
  lessonNumber: 10,
  words: [],
  milestone: true,
  milestoneNumber: 1,
  milestonesInAll: 10,
  lastOfAll: false,
  perfect: false,
};

beforeEach(async () => {
  await Promise.all([db.gifts.clear(), db.settings.clear(), db.stats.clear()]);
  await saveSettings({ language: 'en', onboarded: true, details: NO_DETAILS });
});

/** Keeps the halfway gift — the name in calligraphy — on the device. */
async function keepNameGift() {
  const [name] = giftsFor(
    { ...finished, lessonNumber: 50, milestoneNumber: 5, milestonesInAll: 10 },
    new Date('2026-12-08T09:00:00Z'),
  ).filter((gift) => gift.kind === 'name');
  await db.gifts.put({ ...name!, seen: false });
}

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
  it('says plainly that nothing has been given yet', async () => {
    await open();
    expect(screen.getByText(/Finish a place on the path/)).toBeTruthy();
  });

  it('shows a gift that was given, and lets it be shared', async () => {
    const [feather] = giftsFor(finished, new Date('2026-12-08T09:00:00Z'));
    await db.gifts.put({ ...feather!, seen: false });

    const user = userEvent.setup();
    await open();

    const card = await screen.findByTestId('gift-feather-lesson-10');

    await user.click(card);
    expect(await screen.findByTestId('share-feather-lesson-10')).toBeTruthy();
    expect(screen.getByText(/A feather from Hudhud, for 10 lessons/)).toBeTruthy();
  });

  it('opens a certificate as a sheet of paper, to be printed', async () => {
    const certificate = giftsFor(
      { ...finished, lessonNumber: 100, lastOfAll: true },
      new Date('2026-12-08T09:00:00Z'),
    ).find((gift) => gift.kind === 'certificate')!;
    await db.gifts.put({ ...certificate, seen: false });

    const user = userEvent.setup({ delay: null });
    await open();

    await user.click(await screen.findByTestId('gift-certificate-course'));
    // The certificate's own screen, not the square card the other gifts get.
    expect(await screen.findByTestId('certificate')).toBeTruthy();
    expect(screen.getByTestId('print-certificate')).toBeTruthy();
    expect(screen.queryByTestId('share-certificate-course')).toBeNull();
  });

  it('asks for a name on the name card where none has been given', async () => {
    await keepNameGift();

    const user = userEvent.setup({ delay: null });
    await open();

    await user.click(await screen.findByTestId('gift-name-in-calligraphy'));
    expect(await screen.findByTestId('name-missing')).toBeTruthy();
    // On the card itself, and under it as the gift's name.
    expect(screen.getAllByText('Your name in calligraphy').length).toBe(2);
  });

  it('writes the name on the name card once one has been given', async () => {
    await keepNameGift();
    await saveSettings({ details: { ...NO_DETAILS, name: 'Abdur Rahman', age: 'adult' } });

    await open();
    expect(await screen.findByText('Abdur Rahman')).toBeTruthy();
    expect(screen.queryByTestId('name-missing')).toBeNull();
  });

  it('writes a child’s first name on it and never the whole of it', async () => {
    await keepNameGift();
    await saveSettings({ details: { ...NO_DETAILS, name: 'Abdur Rahman', age: 'child' } });

    await open();
    expect(await screen.findByText('Abdur')).toBeTruthy();
    expect(screen.queryByText('Abdur Rahman')).toBeNull();
  });

});
