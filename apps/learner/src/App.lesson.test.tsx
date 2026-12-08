import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from './data/fixtures.ts';
import { meaningIn } from './data/types.ts';

/**
 * End-to-end through the UI: onboard, open the first lesson, answer every step
 * correctly, and arrive at the completion screen with XP and a streak.
 *
 * Runs in jsdom rather than a real browser, so it proves the flow and the
 * wiring, not rendering on a device. Word data is stubbed at the data layer so
 * the test never touches the network.
 */

vi.mock('./data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => [],
  loadRegions: async () => [],
}));

const { App } = await import('./App.tsx');
const { db } = await import('./store/db.ts');

/** Maps a fixture's Arabic to its English meaning, to answer correctly. */
const MEANING_BY_ARABIC = new Map(
  FIXTURE_WORDS.map((word) => [word.arabic, meaningIn(word, 'en')!]),
);
const ARABIC_BY_MEANING = new Map(
  FIXTURE_WORDS.map((word) => [meaningIn(word, 'en')!, word.arabic]),
);

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.progress.clear(), db.stats.clear(), db.words.clear()]);
});

describe('completing a lesson', () => {
  it('walks from first open to lesson complete', async () => {
    const user = userEvent.setup();
    render(<App />);

    // --- Onboarding: language, then daily goal -----------------------------
    // Bangla is selected to begin with, so the screen opens in Bangla and
    // switches as soon as English is chosen.
    await user.click(await screen.findByTestId('choose-language-en', {}, { timeout: 10_000 }));
    await screen.findByText('Choose your language');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await screen.findByText(/How much time would you like to give the Quran/);
    await user.click(screen.getByTestId('choose-goal-5'));
    await user.click(screen.getByRole('button', { name: "Let's begin" }));

    // --- Home: the first lesson is the current one -------------------------
    const firstLesson = await screen.findByTestId('lesson-region-hira-lesson-1');
    expect(firstLesson.dataset.state).toBe('current');
    await user.click(firstLesson);

    // --- Re-read a word card before answering anything ---------------------
    // Forward to the second card, back to the first, and the lesson carries on
    // from there. The word must not be counted as new twice.
    await user.click(await screen.findByTestId('intro-continue'));
    await user.click(await screen.findByTestId('intro-back'));
    await waitFor(() => expect(screen.queryByTestId('intro-back')).toBeNull());
    expect(screen.getByTestId('intro-progress').textContent).toBe('Word 1 of 5');

    // --- Answer every step until the lesson ends ---------------------------
    let guard = 0;
    while (guard++ < 120) {
      if (screen.queryByTestId('lesson-done')) break;
      // The last answer ends the lesson, and the completion screen arrives a
      // moment later — what it was given has to be worked out first. Waiting
      // for it here keeps the loop from answering a screen on its way out.
      if (!screen.queryByTestId('lesson-quit')) {
        await waitFor(() => expect(screen.queryByTestId('lesson-done')).not.toBeNull(), {
          timeout: 10_000,
        });
        break;
      }
      await answerOneStep(user);
    }

    // --- Completion screen -------------------------------------------------
    await screen.findByText('Lesson complete', {}, { timeout: 10_000 });
    // The XP counts up, so it is read from its own line rather than matched
    // as one run of text.
    expect(screen.getByTestId('earned-xp').textContent).toMatch(/\+\d+/);
    // Five words were introduced, and the one that was re-read counts once.
    expect(screen.getByText('New').previousElementSibling?.textContent).toBe('5');
    // Finishing a lesson starts the streak. The stats row names it.
    expect(screen.getByText('Streak').previousElementSibling?.textContent).toBe('1');

    await user.click(screen.getByTestId('lesson-done'));

    // Back home, the lesson now reads as done and progress was saved.
    const afterwards = await screen.findByTestId('lesson-region-hira-lesson-1');
    expect(afterwards.dataset.state).toBe('done');

    const stats = await db.stats.get('stats');
    expect(stats?.xp).toBeGreaterThan(0);
    expect(stats?.lessonsCompleted).toContain('region-hira-lesson-1');
    expect(await db.progress.count()).toBeGreaterThan(0);
  });
});

/**
 * Clicks something, unless it has already left the screen.
 *
 * Every step is read, then clicked, and a re-render in between leaves the node
 * this test is holding detached. Clicking it then fails deep inside jsdom
 * rather than saying anything useful, so it is checked first.
 */
async function click(
  user: ReturnType<typeof userEvent.setup>,
  node: Element | null | undefined,
): Promise<void> {
  if (!node || !node.isConnected) return;
  try {
    await user.click(node);
  } catch {
    // The screen can be replaced while the click is being delivered — the
    // last answer of a lesson ends it. jsdom then fails somewhere deep in its
    // selection handling, which says nothing about the app. The loop simply
    // reads the screen again; if the lesson really is stuck, the wait for the
    // completion screen below is what says so.
    if (node.isConnected) throw new Error('the click failed on a live element');
  }
}

/** Works out which exercise is on screen and answers it correctly. */
async function answerOneStep(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  // Intro card
  const intro = screen.queryByTestId('intro-continue');
  if (intro) {
    await click(user, intro);
    return;
  }

  // Match pairs: click each Arabic then its meaning.
  if (screen.queryByText('Match the pairs')) {
    for (const word of FIXTURE_WORDS) {
      const wordButton = screen.queryByTestId(`match-word-${word.id}`);
      const meaningButton = screen.queryByTestId(`match-meaning-${word.id}`);
      if (wordButton && meaningButton && !wordButton.hasAttribute('disabled')) {
        await click(user, wordButton);
        await click(user, meaningButton);
      }
    }
    await settle();
    return;
  }

  // Flashcard
  const knowIt = screen.queryByRole('button', { name: 'I know it' });
  if (knowIt) {
    await click(user, knowIt);
    await settle();
    return;
  }

  // Spot the word: fixtures put the word at position 2, so index 1.
  if (screen.queryByText('Find the word in the ayah')) {
    await click(user, screen.queryByTestId('token-1'));
    await settle();
    return;
  }

  // Arabic -> meaning
  if (screen.queryByText('Choose the meaning')) {
    const arabic = document.querySelector('[lang="ar"]')?.textContent?.trim() ?? '';
    const answer = MEANING_BY_ARABIC.get(arabic);
    if (answer) {
      await click(user, screen.queryByText(answer));
      await settle();
      return;
    }
  }

  // Meaning -> Arabic
  if (screen.queryByText('Choose the Arabic')) {
    const prompt = screen.getByText(/demo word \d+ \(not real content\)/).textContent ?? '';
    const arabic = ARABIC_BY_MEANING.get(prompt.trim());
    const target = [...document.querySelectorAll('button [lang="ar"]')].find(
      (node) => node.textContent?.trim() === arabic,
    );
    if (target?.parentElement) {
      await click(user, target.parentElement);
      await settle();
      return;
    }
  }

  // Nothing recognised: let the UI settle and try again.
  await settle();
}

/** Waits out the feedback pause between steps. */
async function settle(): Promise<void> {
  await waitFor(() => expect(screen.queryByText('That’s right')).toBeNull(), { timeout: 4000 });
}
