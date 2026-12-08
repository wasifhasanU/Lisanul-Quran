import { APP_NAME } from '../copy.ts';
import type { Gift } from '../domain/gifts.ts';
import type { Language } from '../data/types.ts';

/**
 * Sharing a gift.
 *
 * Every gift can be shared, through the device's own share sheet, and nothing
 * in the app is ever locked behind sharing: there is no "share to unlock" and
 * no "share to keep your streak" (spec 3.3, and 2.6). A learner who never
 * shares anything loses nothing at all.
 *
 * **What is shared about the learner: nothing.** The app holds no name, no age
 * and no account — so a shared card carries the ayah, its citation and the
 * app's name, and that is all. That is also what satisfies the rule for
 * children's accounts (first name only, never a full name, never an age): the
 * safest way to honour it is to have nothing to leak. `shareText` below takes
 * no learner details, by design, so a later change cannot quietly add one
 * without being read here first.
 *
 * Where the share sheet cannot take a picture the card is saved to the device
 * instead, which is also how "downloadable" wallpapers work (spec 3.3).
 */

export type ShareOutcome = 'shared' | 'saved' | 'cancelled' | 'unavailable';

/** What a shared gift says. No learner details, ever — see the note above. */
export function shareText(gift: Gift, language: Language, citation?: string): string {
  const bn = language === 'bn';
  const lines: string[] = [];

  if (gift.ayah) {
    lines.push(gift.ayah.text);
    if (citation) lines.push(citation);
  }
  lines.push(gift.because[bn ? 'bn' : 'en']);
  lines.push(APP_NAME[language]);
  return lines.join('\n');
}

/**
 * Hands the card to the device: the share sheet if there is one, the
 * downloads folder if there is not.
 */
export async function shareCard(
  image: Blob | null,
  text: string,
  filename: string,
): Promise<ShareOutcome> {
  const file = image ? new File([image], filename, { type: 'image/png' }) : null;
  const sheet = navigator.share?.bind(navigator);

  if (sheet && file && navigator.canShare?.({ files: [file] })) {
    try {
      await sheet({ files: [file], text });
      return 'shared';
    } catch (error) {
      // A learner closing the sheet is not a failure, and is not reported as
      // one: the app says nothing and leaves them where they were.
      if (isCancelled(error)) return 'cancelled';
    }
  }

  if (sheet) {
    try {
      await sheet({ text });
      return 'shared';
    } catch (error) {
      if (isCancelled(error)) return 'cancelled';
    }
  }

  if (image) return save(image, filename) ? 'saved' : 'unavailable';
  return 'unavailable';
}

/** Saves the card to the device. Used on its own for wallpapers. */
export function save(image: Blob, filename: string): boolean {
  if (typeof URL.createObjectURL !== 'function') return false;
  const url = URL.createObjectURL(image);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Long enough for the browser to have taken the bytes.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

function isCancelled(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}
