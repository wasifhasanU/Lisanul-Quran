import { APP_NAME } from '../copy.ts';
import type { Gift } from './gifts.ts';
import type { Language } from '../data/types.ts';

/**
 * Gifts to give (spec 3.3).
 *
 * Some places on the path leave the learner something that is not theirs to
 * keep: an ayah card to put somebody's name on and send — a grandmother, a
 * friend, a teacher — along with an open invitation to come and learn too.
 * The app is free, so the invitation costs nobody anything and promises
 * nothing that has to be paid for later.
 *
 * Two rules it is built to keep:
 *
 *   - **Nothing is unlocked by giving it.** Not a streak, not a lesson, not a
 *     feather. A learner who gives nothing away loses nothing (spec 2.6).
 *   - **The name written on it is never stored.** It is somebody else's name,
 *     typed for one card, and the app has no business keeping it: it goes onto
 *     the card and nowhere else. What is recorded on the device is that the
 *     gift was given, and when — enough for the vault to stop offering it
 *     twice, and nothing more.
 *
 * And, as with every share, nothing about the learner travels: `shareText` in
 * `share/share.ts` says why, and the text below adds only what the learner
 * typed for the card themselves.
 */

/** As long as a dedication can get: a line on a card, not a letter. */
export const DEDICATION_LIMIT = 40;

/**
 * The name as it will be written, with the outside spaces tidied and nothing
 * else changed. An empty one is not an error: a card can go unaddressed.
 */
export function cleanDedication(text: string): string {
  return text.trim().replace(/\s+/g, ' ').slice(0, DEDICATION_LIMIT);
}

/** The line above the ayah: "For Amma", or nothing at all. */
export function dedicationLine(name: string, language: Language): string | undefined {
  const written = cleanDedication(name);
  if (written === '') return undefined;
  return language === 'bn' ? `${written}-এর জন্য` : `For ${written}`;
}

export interface GivingText {
  gift: Gift;
  /** What the learner typed, before tidying. */
  dedication: string;
  language: Language;
  /** The ayah's citation, where the card carries an ayah. */
  citation?: string;
  /** Where the app lives, as the device knows it. Never written down here. */
  home?: string;
}

/**
 * What goes out with the picture.
 *
 * The ayah as it is stored, its citation, the name the learner wrote, and an
 * invitation. No count, no streak, no progress, nothing about who sent it
 * beyond the words they chose.
 */
export function givingText({ gift, dedication, language, citation, home }: GivingText): string {
  const bn = language === 'bn';
  const lines: string[] = [];

  const line = dedicationLine(dedication, language);
  if (line) lines.push(line);

  if (gift.ayah) {
    lines.push(gift.ayah.text);
    if (citation) lines.push(citation);
  }

  lines.push(
    bn
      ? 'কুরআনের শব্দগুলো শিখছি। আপনিও আসুন — পুরোটাই বিনামূল্যে।'
      : 'I am learning the words of the Quran. Come and learn too — all of it is free.',
  );
  lines.push(home ? `${APP_NAME[language]} — ${home}` : APP_NAME[language]);

  return lines.join('\n');
}

/** The file a given card is sent as. */
export function givingFilename(gift: Gift): string {
  return `${gift.id}.png`;
}
