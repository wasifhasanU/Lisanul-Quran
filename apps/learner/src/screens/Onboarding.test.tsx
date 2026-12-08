import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { APP_NAME, copy } from '../copy.ts';

/**
 * The language screen is the only screen that shows both languages at once.
 *
 * What is asserted here is which name is the large one and which is small,
 * through `data-role`, rather than a font size: the sizes are animated by a
 * spring and jsdom reports whatever the animation has reached, which would make
 * the test a race. `data-role` is the state the animation is animating towards,
 * so it is the honest thing to check.
 */

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: [],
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

const { Onboarding } = await import('./Onboarding.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db } = await import('../store/db.ts');

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.progress.clear(), db.stats.clear()]);
});

function renderOnboarding() {
  return render(
    <AppProvider>
      <Onboarding />
    </AppProvider>,
  );
}

const roleOf = (language: 'bn' | 'en') =>
  screen.getByTestId(`app-name-${language}`).getAttribute('data-role');

describe('the language screen', () => {
  it('opens with Bangla selected and its name large', async () => {
    renderOnboarding();

    expect(screen.getByTestId('app-name-bn').textContent).toBe(APP_NAME.bn);
    expect(screen.getByTestId('app-name-en').textContent).toBe(APP_NAME.en);
    expect(roleOf('bn')).toBe('primary');
    expect(roleOf('en')).toBe('secondary');
    expect(screen.getByTestId('choose-language-bn').getAttribute('aria-pressed')).toBe('true');
  });

  it('swaps which name is large when the other language is tapped', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    await user.click(screen.getByTestId('choose-language-en'));
    expect(roleOf('en')).toBe('primary');
    expect(roleOf('bn')).toBe('secondary');

    // And back again.
    await user.click(screen.getByTestId('choose-language-bn'));
    expect(roleOf('bn')).toBe('primary');
    expect(roleOf('en')).toBe('secondary');
  });

  it('keeps both names on screen through the swap', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    await user.click(screen.getByTestId('choose-language-en'));
    // Neither name is removed — they trade places, so the swap can be seen.
    expect(screen.getByTestId('app-name-bn')).toBeTruthy();
    expect(screen.getByTestId('app-name-en')).toBeTruthy();
  });

  it('switches the rest of the screen to the chosen language at once', async () => {
    const user = userEvent.setup();
    renderOnboarding();

    expect(screen.getByText(copy('bn').languagePrompt)).toBeTruthy();
    expect(screen.getByRole('button', { name: copy('bn').next })).toBeTruthy();

    await user.click(screen.getByTestId('choose-language-en'));

    // No press of Next needed: the copy follows the selection.
    expect(screen.getByText(copy('en').languagePrompt)).toBeTruthy();
    expect(screen.getByText(copy('en').languageHint)).toBeTruthy();
    expect(screen.getByRole('button', { name: copy('en').next })).toBeTruthy();
    expect(screen.queryByText(copy('bn').languagePrompt)).toBeNull();
  });
});

describe('the daily goal screen', () => {
  async function reachGoalScreen(language: 'bn' | 'en') {
    const user = userEvent.setup();
    renderOnboarding();
    await user.click(screen.getByTestId(`choose-language-${language}`));
    await user.click(screen.getByRole('button', { name: copy(language).next }));
    return user;
  }

  it('is entirely in the chosen language', async () => {
    await reachGoalScreen('en');

    const t = copy('en');
    expect(screen.getByText(t.goalTitle)).toBeTruthy();
    expect(screen.getByText(t.goalSubtitle)).toBeTruthy();
    expect(screen.getByText(t.goals[5].minutes)).toBeTruthy();
    expect(screen.getByText(t.goals[5].description)).toBeTruthy();
    expect(screen.getByText(t.goals[10].description)).toBeTruthy();
    expect(screen.getByText(t.goals[15].description)).toBeTruthy();
    expect(screen.getByRole('button', { name: t.begin })).toBeTruthy();
  });

  it('writes its numbers in Bangla digits in Bangla', async () => {
    await reachGoalScreen('bn');

    expect(screen.getByText('৫ মিনিট')).toBeTruthy();
    expect(screen.getByText('১০ মিনিট')).toBeTruthy();
    expect(screen.getByText('১৫ মিনিট')).toBeTruthy();
    // No Latin digits anywhere on a Bangla screen.
    expect(document.body.textContent).not.toMatch(/[0-9]/);
  });

  it('goes back to the language screen, where the language can be changed', async () => {
    const user = await reachGoalScreen('en');

    await user.click(screen.getByTestId('goal-back'));

    expect(screen.getByText(copy('en').languagePrompt)).toBeTruthy();
    // The choice made earlier is still showing, and can be swapped again.
    expect(roleOf('en')).toBe('primary');
    await user.click(screen.getByTestId('choose-language-bn'));
    expect(roleOf('bn')).toBe('primary');
  });

  it('saves the language and the goal the learner picked', async () => {
    const user = await reachGoalScreen('en');

    await user.click(screen.getByTestId('choose-goal-15'));
    await user.click(screen.getByRole('button', { name: copy('en').begin }));

    await waitFor(async () => {
      const settings = await db.settings.get('settings');
      expect(settings?.language).toBe('en');
      expect(settings?.dailyGoalMinutes).toBe(15);
      expect(settings?.onboarded).toBe(true);
    });
  });
});
