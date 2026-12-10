import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.ts';

/**
 * The order the words are taught in, written down.
 *
 * The order used to be worked out afresh on every import: the words by
 * frequency, in three interleaved streams. That is how it was *found*, and it
 * is the right way to find it. It is the wrong way to keep it.
 *
 * A learner who has walked a stretch of path has that stretch in their hands.
 * Re-deriving it means one new published word can shift every lesson after it,
 * and the lesson someone finished last week teaches different words this week.
 * So the result of that computation is frozen here, once, and this file is the
 * authority from then on.
 *
 * What that means in practice:
 *
 *   - A word that is already here never moves again. Not for a better fit, not
 *     for a new source, not ever.
 *   - A newly published word is not squeezed in among them. It goes on the end
 *     of the path, after everything already settled, however common it is.
 *     That is a smaller harm than reshuffling a path people are walking.
 *
 * `pnpm freeze` writes this from the current dataset. It is meant to be run
 * deliberately, by someone who means to settle a new stretch of path — not as
 * part of a build.
 */

export const FROZEN_FILE = path.join(ROOT, 'data', 'word-order.json');

export interface Frozen {
  version: number;
  frozen_at: string;
  /** Why this file exists, for whoever opens it next. */
  note: string;
  /** Import key -> where the word comes on the path, from 1. */
  words: Record<string, number>;
}

/**
 * Version 2 is the plain path: one run of lessons, no places.
 *
 * Version 1 cut the path into regions and recorded a region per word. That
 * arrangement is gone, and with it any way to read a version 1 file: its
 * order was the region order, which no longer means anything. A version 1
 * file is refused rather than half-understood.
 */
export const FROZEN_VERSION = 2;

const WHY =
  'The order the words are taught in, frozen. Authored from here on: a word in this file ' +
  'never changes position, and a word not in it goes on the end of the path. ' +
  'See src/frozen.ts. Regenerate only with pnpm freeze, and only when settling a new ' +
  'stretch of path.';

export function readFrozen(file = FROZEN_FILE): Frozen | null {
  if (!fs.existsSync(file)) return null;
  const frozen = JSON.parse(fs.readFileSync(file, 'utf8')) as Frozen;
  if (frozen.version !== FROZEN_VERSION) {
    throw new Error(
      `${file} is version ${frozen.version}; this build understands ${FROZEN_VERSION}.`,
    );
  }
  return frozen;
}

export interface Freezable {
  words: ReadonlyArray<{ import_key: string; sort_order: number }>;
}

/** Everything on the path, as it stands, ready to be written down. */
export function freeze(course: Freezable, now = new Date()): Frozen {
  const words: Record<string, number> = {};
  for (const word of [...course.words].sort((a, b) => a.sort_order - b.sort_order)) {
    words[word.import_key] = word.sort_order;
  }

  return {
    version: FROZEN_VERSION,
    frozen_at: now.toISOString(),
    note: WHY,
    words,
  };
}

export function writeFrozen(frozen: Frozen, file = FROZEN_FILE): string {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(frozen, null, 2)}\n`, 'utf8');
  return file;
}

/** The last position the frozen path uses, or 0 when nothing is settled. */
export function settledUpTo(frozen: Frozen | null): number {
  const places = Object.values(frozen?.words ?? {});
  return places.length === 0 ? 0 : Math.max(...places);
}
