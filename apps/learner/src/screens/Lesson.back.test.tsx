import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { copy } from '../copy.ts';
import { DEFAULT_SETTINGS } from '../store/db.ts';
import type { Language } from '../data/types.ts';

/**
 * Going back through the new-word cards, and only there.
 *
 * The rule the lesson has to keep is that a learner may re-read a word card
 * they have already seen, but may never step back into an exercise — the
 * previous exercise holds an answer they have already given, and seeing it
 * again would be peeking.
 *
 * Cards cross-fade, so every assertion after a tap waits for the card to
 * arrive rather than reading the screen mid-transition.
 */

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
    source: 'network' as const,
    lastSyncedAt: null,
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

const { Lesson } = await import('./Lesson.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db } = await import('../store/db.ts');

const LESSON_WORDS = FIXTURE_WORDS.slice(0, 3);
const TOTAL = String(LESSON_WORDS.length);

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.progress.clear(), db.stats.clear()]);
});

async function openLesson(language: Language = 'en') {
  await db.settings.put({ ...DEFAULT_SETTINGS, language, onboarded: true });
  const user = userEvent.setup();
  render(
    <AppProvider>
      <Lesson lessonId="back-nav" words={LESSON_WORDS} onFinish={() => {}} onQuit={() => {}} />
    </AppProvider>,
  );
  // The provider loads its settings asynchronously; the first card is only
  // really the first card once the chosen language is on screen.
  await atCard(language, 1);
  return user;
}

/** Waits until the given word card is the one showing. */
async function atCard(language: Language, position: number): Promise<void> {
  const expected = copy(language).wordOf(
    language === 'bn' ? BANGLA[position]! : String(position),
    language === 'bn' ? BANGLA[Number(TOTAL)]! : TOTAL,
  );
  await waitFor(() => expect(screen.getByTestId('intro-progress').textContent).toBe(expected), {
    timeout: 10_000,
  });
}

const BANGLA = ['০', '১', '২', '৩', '৪', '৫'];

const shownWord = () => document.querySelector('[lang="ar"]')?.textContent?.trim();
const forward = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByTestId('intro-continue'));
const back = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByTestId('intro-back'));

describe('the new-word cards', () => {
  it('has no way back from the first card', async () => {
    await openLesson();
    expect(screen.queryByTestId('intro-back')).toBeNull();
  });

  it('offers a way back from the second card onwards', async () => {
    const user = await openLesson();

    await forward(user);
    await atCard('en', 2);
    expect(screen.getByTestId('intro-back')).toBeTruthy();
  });

  it('returns to the previous word, showing that word again', async () => {
    const user = await openLesson();

    const first = shownWord();
    await forward(user);
    await atCard('en', 2);
    expect(shownWord()).not.toBe(first);

    await back(user);
    await atCard('en', 1);

    expect(shownWord()).toBe(first);
    expect(screen.queryByTestId('intro-back')).toBeNull();
  });

  it('steps back more than once', async () => {
    const user = await openLesson();

    const first = shownWord();
    await forward(user);
    await atCard('en', 2);
    await forward(user);
    await atCard('en', 3);

    await back(user);
    await atCard('en', 2);
    await back(user);
    await atCard('en', 1);
    expect(shownWord()).toBe(first);
  });

  it('counts a word as learned once, however often it is revisited', async () => {
    const user = await openLesson();

    await forward(user);
    await atCard('en', 2);
    await back(user);
    await atCard('en', 1);
    await forward(user);
    await atCard('en', 2);
    await back(user);
    await atCard('en', 1);
    await forward(user);
    await atCard('en', 2);

    // One card was left behind, three times over — one word on record, not three.
    await waitFor(async () => expect(await db.progress.count()).toBe(1));
  });

  it('does not skip a word when "Got it" is tapped twice', async () => {
    const user = await openLesson();

    // The card takes a moment to leave and its button is still on screen while
    // it does, so an impatient second tap arrives from the card just left.
    const button = screen.getByTestId('intro-continue');
    await user.click(button);
    await user.click(button);

    await atCard('en', 2);
    // Card two, not card three: no word was skipped past unseen.
    expect(screen.getByTestId('intro-progress').textContent).toBe(copy('en').wordOf('2', TOTAL));
    await waitFor(async () => expect(await db.progress.count()).toBe(1));
  });

  it('stops offering a way back once the exercises begin', async () => {
    const user = await openLesson();

    for (let position = 1; position <= LESSON_WORDS.length; position++) {
      await atCard('en', position);
      await forward(user);
    }

    // The cards are done: an exercise is showing and there is no way back.
    await waitFor(() => expect(screen.queryByTestId('intro-progress')).toBeNull());
    expect(screen.queryByTestId('intro-continue')).toBeNull();
    expect(screen.queryByTestId('intro-back')).toBeNull();
  });

  it('writes the card count in Bangla digits in Bangla', async () => {
    const user = await openLesson('bn');

    expect(screen.getByTestId('intro-progress').textContent).toBe(copy('bn').wordOf('১', '৩'));
    await forward(user);
    await atCard('bn', 2);
  });
});
