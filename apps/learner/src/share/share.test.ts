import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareCard, shareText } from './share.ts';
import { giftsFor, type Finished } from '../domain/gifts.ts';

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

/** The feather a milestone gives: the plain case, with no ayah on it. */
const feather = giftsFor(finished, new Date('2026-12-08T09:00:00Z'))[0]!;

function withNavigator(patch: Record<string, unknown>) {
  const before: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    before[key] = (navigator as unknown as Record<string, unknown>)[key];
    Object.defineProperty(navigator, key, { value, configurable: true, writable: true });
  }
  return () => {
    for (const [key, value] of Object.entries(before)) {
      Object.defineProperty(navigator, key, { value, configurable: true, writable: true });
    }
  };
}

let restore = () => {};
afterEach(() => {
  restore();
  restore = () => {};
  vi.restoreAllMocks();
});

describe('what a shared gift says', () => {
  it('carries the reason and the app’s name', () => {
    const text = shareText(feather, 'en');
    expect(text).toContain('10 lessons');
    expect(text).toContain('Lisanul Quran');
  });

  it('says it in the language being learned', () => {
    expect(shareText(feather, 'bn')).toContain('পাঠের জন্য');
  });

  it('carries the ayah exactly as stored, with its citation', () => {
    const ayah = { surah: 112, ayah: 1, text: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ' };
    const card = { ...feather, ayah };
    const text = shareText(card, 'en', 'Al-Ikhlas 112:1');
    expect(text).toContain(ayah.text);
    expect(text).toContain('Al-Ikhlas 112:1');
  });

  it('names nobody: the app holds no name or age to share', () => {
    // The signature takes no learner details at all, which is the point. If a
    // name is ever stored, adding it here has to be a deliberate edit of a
    // file that says why it must not be (see src/share/share.ts).
    expect(shareText.length).toBeLessThanOrEqual(3);
    expect(shareText(feather, 'en')).not.toMatch(/@|\d{4}-\d{2}-\d{2}/);
  });
});

describe('handing the card to the device', () => {
  const image = new Blob(['png'], { type: 'image/png' });

  it('uses the share sheet with the picture when it takes one', async () => {
    const share = vi.fn(async (_data: ShareData) => undefined);
    restore = withNavigator({ share, canShare: () => true });

    expect(await shareCard(image, 'hello', 'gift.png')).toBe('shared');
    const payload = share.mock.calls[0]![0] as { files: File[]; text: string };
    expect(payload.files[0]!.name).toBe('gift.png');
    expect(payload.text).toBe('hello');
  });

  it('falls back to text where pictures cannot be shared', async () => {
    const share = vi.fn(async (_data: ShareData) => undefined);
    restore = withNavigator({ share, canShare: () => false });

    expect(await shareCard(image, 'hello', 'gift.png')).toBe('shared');
    expect(share.mock.calls[0]![0]).toEqual({ text: 'hello' });
  });

  it('treats closing the sheet as nothing having happened', async () => {
    const abort = Object.assign(new Error('closed'), { name: 'AbortError' });
    const share = vi.fn(async () => {
      throw abort;
    });
    restore = withNavigator({ share, canShare: () => true });

    expect(await shareCard(image, 'hello', 'gift.png')).toBe('cancelled');
  });

  it('saves the picture to the device where there is no share sheet', async () => {
    restore = withNavigator({ share: undefined, canShare: undefined });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:gift');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    expect(await shareCard(image, 'hello', 'gift.png')).toBe('saved');
    expect(click).toHaveBeenCalled();
  });

  it('says plainly when there is nothing it can do', async () => {
    restore = withNavigator({ share: undefined, canShare: undefined });
    expect(await shareCard(null, 'hello', 'gift.png')).toBe('unavailable');
  });
});
