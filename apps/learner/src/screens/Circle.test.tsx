import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { NO_DETAILS } from '../domain/learner.ts';
import type { CircleMembership, CircleState } from '../domain/circle.ts';

/**
 * The family circle screen.
 *
 * What is held in place: a child cannot join without a parent's agreement,
 * the screen says what leaves the device before anything does, the circle is
 * shown as a shared thing with nobody ranked, and leaving is asked about
 * first.
 */

vi.mock('../data/words.ts', () => ({
  loadPublishedWords: async () => ({
    words: FIXTURE_WORDS,
    source: 'network' as const,
    lastSyncedAt: new Date().toISOString(),
  }),
  loadSurahs: async () => [],
  loadRegions: async () => [],
  NETWORK_TIMEOUT_MS: 5_000,
}));

vi.mock('../data/content.ts', () => ({
  loadStories: async () => [],
  loadChapters: async () => [],
  loadFeelings: async () => [],
  loadFeelingCards: async () => [],
  loadHeroes: async () => [],
}));

const MEMBERSHIP: CircleMembership = {
  circleId: 'c1',
  memberId: 'm1',
  secret: 's1',
  name: 'Amma',
  joinedAt: '2026-12-01T09:00:00.000Z',
};

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const STATE: CircleState = {
  circleId: 'c1',
  code: 'ABC234',
  members: [
    { id: 'm1', name: 'Amma', joinedAt: '2026-12-01T09:00:00.000Z', days: [] },
    {
      id: 'm2',
      name: 'Abdur',
      joinedAt: '2026-12-02T09:00:00.000Z',
      days: [{ day: today(), lessons: 2 }],
    },
  ],
};

/** Nothing in a test may reach a real database. */
const calls = { created: 0, joined: 0, left: 0 };
let joinAnswer: CircleMembership | 'no-circle' | 'unavailable' = MEMBERSHIP;

vi.mock('../data/circle.ts', () => ({
  createCircle: async () => {
    calls.created += 1;
    return MEMBERSHIP;
  },
  joinCircle: async () => {
    calls.joined += 1;
    return joinAnswer;
  },
  fetchCircleState: async () => STATE,
  pushCircleDay: async () => true,
  leaveCircle: async () => {
    calls.left += 1;
    return true;
  },
}));

const { Circle } = await import('./Circle.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, saveSettings } = await import('../store/db.ts');

beforeEach(async () => {
  calls.created = 0;
  calls.joined = 0;
  calls.left = 0;
  joinAnswer = MEMBERSHIP;
  await Promise.all([
    db.settings.clear(),
    db.stats.clear(),
    db.circle.clear(),
    db.circleState.clear(),
    db.circleQueue.clear(),
  ]);
  await saveSettings({
    language: 'en',
    onboarded: true,
    details: { ...NO_DETAILS, name: 'Amma', age: 'adult' },
  });
});

async function open() {
  render(
    <AppProvider>
      <Circle onBack={() => undefined} />
    </AppProvider>,
  );
  await screen.findByText('Family circle', {}, { timeout: 10_000 });
}

describe('before there is a circle', () => {
  it('says what leaves the device, and names it, before anything does', async () => {
    await open();
    const note = await screen.findByText(/What goes to the circle/);
    expect(note.textContent).toContain('“Amma”');
    expect(note.textContent).toContain('no words, no scores, no email');
  });

  it('asks for a name first where none has been given', async () => {
    await saveSettings({ details: { ...NO_DETAILS, age: 'adult' } });
    await open();
    expect((await screen.findByTestId('circle-blocked')).textContent).toContain(
      'Add a name in Settings',
    );
    expect(screen.queryByTestId('start-circle')).toBeNull();
  });

  it('will not let a child’s account in without a parent’s agreement', async () => {
    await saveSettings({ details: { ...NO_DETAILS, name: 'Abdur Rahman', age: 'child' } });
    await open();
    expect((await screen.findByTestId('circle-blocked')).textContent).toContain(
      'a parent’s agreement',
    );
    expect(screen.queryByTestId('start-circle')).toBeNull();
    expect(screen.queryByTestId('join-circle')).toBeNull();
  });

  it('cannot join on half a code', async () => {
    const user = userEvent.setup({ delay: null });
    await open();
    await user.type(await screen.findByTestId('circle-code'), 'ABC2');
    expect((screen.getByTestId('join-circle') as HTMLButtonElement).disabled).toBe(true);
  });

  it('says plainly when a code opens nothing', async () => {
    joinAnswer = 'no-circle';
    const user = userEvent.setup({ delay: null });
    await open();

    await user.type(await screen.findByTestId('circle-code'), 'ZZZ234');
    await user.click(screen.getByTestId('join-circle'));

    expect((await screen.findByTestId('circle-said')).textContent).toContain(
      'No circle has that code',
    );
  });
});

describe('once there is one', () => {
  it('shows what the circle has kept together, and its code to pass on', async () => {
    const user = userEvent.setup({ delay: null });
    await open();
    await user.click(await screen.findByTestId('start-circle'));

    expect(calls.created).toBe(1);
    // One person studied today, so the circle has its day.
    expect((await screen.findByTestId('circle-streak')).textContent).toContain('1');
    expect((await screen.findByTestId('circle-week')).textContent).toContain('2 lessons together');
    expect((await screen.findByTestId('circle-code-shown')).textContent).toBe('ABC234');
  });

  it('marks who has studied today without putting anybody above anybody', async () => {
    const user = userEvent.setup({ delay: null });
    await open();
    await user.click(await screen.findByTestId('start-circle'));

    const people = await screen.findByTestId('circle-people');
    expect(people.textContent).toContain('Amma');
    expect(people.textContent).toContain('(you)');
    expect(screen.getByTestId('studied-m2')).toBeTruthy();
    // Nobody is marked for not having got to it yet.
    expect(screen.queryByTestId('studied-m1')).toBeNull();
    expect(people.textContent).not.toMatch(/1st|2nd|#1/);
  });

  it('asks before leaving, and does nothing if the answer is no', async () => {
    const user = userEvent.setup({ delay: null });
    await open();
    await user.click(await screen.findByTestId('start-circle'));

    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await user.click(await screen.findByTestId('leave-circle'));
    expect(calls.left).toBe(0);

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByTestId('leave-circle'));

    await waitFor(() => expect(calls.left).toBe(1));
    await waitFor(async () => expect(await db.circle.count()).toBe(0));
  });
});
