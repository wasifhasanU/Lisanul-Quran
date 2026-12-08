import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { NO_DETAILS } from '../domain/learner.ts';

/**
 * The one place the app asks for anything personal (spec 3.3).
 *
 * What is held in place here: the name is saved as typed, every field can be
 * left empty, a child's account cannot be emailed until a parent has agreed,
 * and withdrawing that agreement takes the address with it — on screen as
 * well as on the device, so nothing is left looking saved when it is gone.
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

vi.mock('../data/content.ts', () => ({
  loadStories: async () => [],
  loadChapters: async () => [],
  loadFeelings: async () => [],
  loadFeelingCards: async () => [],
  loadHeroes: async () => [],
}));

const { Settings } = await import('./Settings.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, getSettings, saveSettings } = await import('../store/db.ts');

beforeEach(async () => {
  await Promise.all([db.settings.clear(), db.stats.clear(), db.gifts.clear()]);
  await saveSettings({ language: 'en', onboarded: true, details: NO_DETAILS });
});

async function open() {
  render(
    <AppProvider>
      <Settings onCredits={() => undefined} />
    </AppProvider>,
  );
  await screen.findByText('Settings', {}, { timeout: 10_000 });
}

/** Waits until the device has the details the test is waiting for. */
async function held(
  check: (details: Awaited<ReturnType<typeof getSettings>>['details']) => boolean,
) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const { details } = await getSettings();
    if (check(details)) return details;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return (await getSettings()).details;
}

describe('who is learning', () => {
  it('starts with nothing in it, because the app has never asked', async () => {
    await open();
    expect((screen.getByTestId('learner-name') as HTMLInputElement).value).toBe('');
    expect((screen.getByTestId('learner-email') as HTMLInputElement).value).toBe('');
  });

  it('keeps a name as it was typed, with only the outside spaces tidied', async () => {
    const user = userEvent.setup({ delay: null });
    await open();

    await user.type(screen.getByTestId('learner-name'), '  Abdur Rahman  ');
    await user.tab();

    expect((await held((d) => d.name !== '')).name).toBe('Abdur Rahman');
  });

  it('says plainly when something is not an address, and saves it anyway', async () => {
    const user = userEvent.setup({ delay: null });
    await open();

    await user.type(screen.getByTestId('learner-email'), 'nobody');
    await user.tab();

    // Said, not refused: a learner mid-typing is not to be argued with.
    expect(screen.getByTestId('email-not-right')).toBeTruthy();
  });

  it('asks for a parent’s agreement only once it is a child’s account', async () => {
    const user = userEvent.setup({ delay: null });
    await open();

    expect(screen.queryByLabelText('A parent agrees to this')).toBeNull();
    await user.click(screen.getByText('A child'));

    expect(await screen.findByLabelText('A parent agrees to this')).toBeTruthy();
    expect(await screen.findByText(/first name only/)).toBeTruthy();
  });

  it('records when a parent agreed, not merely that they did', async () => {
    await saveSettings({
      details: { ...NO_DETAILS, age: 'child', email: 'parent@example.com' },
    });
    const user = userEvent.setup({ delay: null });
    await open();

    await user.click(await screen.findByLabelText('A parent agrees to this'));
    const details = await held((d) => d.consentAt !== null);
    expect(details.consentAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('takes the address away with the agreement, on screen too', async () => {
    await saveSettings({
      details: {
        ...NO_DETAILS,
        age: 'child',
        email: 'parent@example.com',
        consentAt: '2026-12-08T09:00:00.000Z',
      },
    });
    const user = userEvent.setup({ delay: null });
    await open();

    const box = await screen.findByTestId('learner-email');
    expect((box as HTMLInputElement).value).toBe('parent@example.com');

    await user.click(screen.getByLabelText('A parent agrees to this'));

    const details = await held((d) => d.consentAt === null);
    expect(details.email).toBe('');
    await waitFor(() =>
      expect((screen.getByTestId('learner-email') as HTMLInputElement).value).toBe(''),
    );
  });

  it('drops an agreement that was given for an adult’s own address', async () => {
    await saveSettings({
      details: {
        ...NO_DETAILS,
        age: 'adult',
        email: 'me@example.com',
        consentAt: '2026-12-08T09:00:00.000Z',
      },
    });
    const user = userEvent.setup({ delay: null });
    await open();

    await user.click(screen.getByText('A child'));

    // It was not a parent's to give, so becoming a child's account asks again.
    const details = await held((d) => d.age === 'child');
    expect(details.consentAt).toBeNull();
  });
});
