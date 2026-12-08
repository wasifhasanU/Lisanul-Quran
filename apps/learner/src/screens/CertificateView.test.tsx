import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { giftsFor, type Finished } from '../domain/gifts.ts';
import { giveConsent, NO_DETAILS } from '../domain/learner.ts';

/**
 * A certificate, opened from the vault.
 *
 * The things worth holding in place here are all about what travels: a
 * certificate prints and saves with nothing leaving the device, the name is a
 * child's first name only, and the one button that sends anywhere is absent
 * until an address has been given — and, for a child, a parent has agreed.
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

/** Nothing in a test may actually post anywhere. */
const posted = vi.fn();
vi.mock('../share/post.ts', () => ({
  sendGift: async (post: unknown) => {
    posted(post);
    return 'sent' as const;
  },
}));

const { CertificateView } = await import('./CertificateView.tsx');
const { AppProvider } = await import('../store/app.tsx');
const { db, saveSettings } = await import('../store/db.ts');

const finished: Finished = {
  lessonId: 'region-hira-lesson-7',
  lessonNumber: 7,
  words: [],
  region: 'hira',
  regionName: { en: 'Cave Hira', bn: 'হেরা গুহা' },
  leftTheRegion: true,
  regionNumber: 1,
  regionsInAll: 14,
  perfect: false,
};

const certificate = giftsFor(finished, new Date('2026-12-08T09:00:00Z')).find(
  (gift) => gift.kind === 'certificate',
)!;

beforeEach(async () => {
  posted.mockClear();
  await Promise.all([db.gifts.clear(), db.settings.clear(), db.stats.clear()]);
  await saveSettings({ language: 'en', onboarded: true, details: NO_DETAILS });
});

async function open() {
  render(
    <AppProvider>
      <CertificateView gift={certificate} onBack={() => undefined} />
    </AppProvider>,
  );
  // The heading is on the screen and on the sheet itself, so there are two.
  await screen.findAllByText('Certificate of completion', {}, { timeout: 10_000 });
}

describe('a certificate', () => {
  it('prints and saves without asking for anything', async () => {
    await open();
    expect(screen.getByTestId('print-certificate')).toBeTruthy();
    expect(screen.getByTestId('share-certificate')).toBeTruthy();
  });

  it('leaves the name blank, and says why, where none was given', async () => {
    await open();
    expect(screen.getByTestId('certificate-blank')).toBeTruthy();
    expect(screen.getByTestId('no-name-note')).toBeTruthy();
  });

  it('writes the name once one has been given', async () => {
    await saveSettings({ details: { ...NO_DETAILS, name: 'Abdur Rahman', age: 'adult' } });
    await open();
    expect(screen.getByTestId('certificate-name').textContent).toBe('Abdur Rahman');
    expect(screen.queryByTestId('no-name-note')).toBeNull();
  });

  it('writes a child’s first name and never the whole of it', async () => {
    await saveSettings({ details: { ...NO_DETAILS, name: 'Abdur Rahman', age: 'child' } });
    await open();
    expect(screen.getByTestId('certificate-name').textContent).toBe('Abdur');
  });

  it('offers no way to email it until an address has been given', async () => {
    await open();
    expect(screen.queryByTestId('email-certificate')).toBeNull();
    expect(screen.getByTestId('email-blocked')).toBeTruthy();
  });

  it('offers no way to email a child’s until a parent has agreed', async () => {
    await saveSettings({
      details: { ...NO_DETAILS, name: 'Abdur', age: 'child', email: 'parent@example.com' },
    });
    await open();
    expect(screen.queryByTestId('email-certificate')).toBeNull();
    expect(screen.getByTestId('email-blocked').textContent).toContain('parent’s consent');
  });

  it('sends only the certificate, and only when asked', async () => {
    await saveSettings({
      details: giveConsent(
        { ...NO_DETAILS, name: 'Abdur', age: 'child', email: 'parent@example.com' },
        new Date(),
      ),
    });
    const user = userEvent.setup({ delay: null });
    await open();

    // Nothing has gone anywhere by simply opening the screen.
    expect(posted).not.toHaveBeenCalled();
    expect(screen.queryByTestId('email-blocked')).toBeNull();

    await user.click(screen.getByTestId('email-certificate'));
    await screen.findByTestId('certificate-said');

    expect(posted).toHaveBeenCalledTimes(1);
    const sent = posted.mock.calls[0]![0] as Record<string, unknown>;
    expect(sent.to).toBe('parent@example.com');
    expect(sent.kind).toBe('certificate');
    expect(sent.filename).toBe('certificate-hira.png');
    // The address and the picture, and nothing else: no progress, no words,
    // no identifier of any kind.
    expect(Object.keys(sent).sort()).toEqual([
      'filename',
      'image',
      'kind',
      'language',
      'subject',
      'to',
    ]);
  });
});
