import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.ts';

/**
 * The journey, written down.
 *
 * The path used to be worked out afresh on every import: the words in learning
 * order, cut into blocks, and each block matched to the place whose ayahs hold
 * most of it. That is how it was *found*, and it was the right way to find it.
 * It is the wrong way to keep it.
 *
 * A learner who has walked a stretch of path has that stretch in their hands.
 * Re-deriving it means one new published word can shift a block boundary, and
 * a place someone finished last week teaches different words this week — the
 * region moves under them, the lesson they remember is not where they left it,
 * and nothing in the app can explain why. So the result of that computation is
 * frozen here, once, and this file is the authority from then on.
 *
 * What that means in practice:
 *
 *   - Every region's position on the path is fixed, and so is every word's
 *     region and its place within it.
 *   - A word that is already here never moves again. Not for a better fit, not
 *     for a new source, not ever.
 *   - A newly published word is not squeezed into an existing region. It waits
 *     for a region or a journey added after the last one, and until there is
 *     one it is simply not on the path. That is a smaller harm than reshuffling
 *     a path people are walking.
 *
 * `pnpm freeze` writes this from the current dataset. It is meant to be run
 * deliberately, by someone who means to settle a new stretch of path — not as
 * part of a build.
 */

export const FROZEN_FILE = path.join(ROOT, 'data', 'journey-order.json');

export interface FrozenRegion {
  key: string;
  /** Where it comes on the path, from 1. */
  number: number;
  journey: number;
}

export interface FrozenWord {
  region: string;
  /** Where the word comes on the whole path, from 1. */
  sort_order: number;
}

export interface Frozen {
  version: number;
  frozen_at: string;
  /** Why this file exists, for whoever opens it next. */
  note: string;
  regions: FrozenRegion[];
  /** Keyed by import key. */
  words: Record<string, FrozenWord>;
}

export const FROZEN_VERSION = 1;

const WHY =
  'The journey, frozen. Authored from here on: a word in this file never changes region ' +
  'or position, and a word not in it goes only into a region or journey added after the ' +
  'last one. See src/frozen.ts. Regenerate only with pnpm freeze, and only when settling ' +
  'a new stretch of path.';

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
  regions: ReadonlyArray<{ key: string; number: number; journey: number }>;
  words: ReadonlyArray<{ import_key: string; region: string; sort_order: number }>;
}

/** Everything placed on the path, as it stands, ready to be written down. */
export function freeze(course: Freezable, now = new Date()): Frozen {
  const words: Record<string, FrozenWord> = {};
  for (const word of [...course.words].sort((a, b) => a.sort_order - b.sort_order)) {
    if (!word.region) continue;
    words[word.import_key] = { region: word.region, sort_order: word.sort_order };
  }

  return {
    version: FROZEN_VERSION,
    frozen_at: now.toISOString(),
    note: WHY,
    regions: [...course.regions]
      .sort((a, b) => a.number - b.number)
      .map((region) => ({ key: region.key, number: region.number, journey: region.journey })),
    words,
  };
}

export function writeFrozen(frozen: Frozen, file = FROZEN_FILE): string {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(frozen, null, 2)}\n`, 'utf8');
  return file;
}

/** The regions this file has already settled. */
export function settledRegions(frozen: Frozen | null): Set<string> {
  return new Set(frozen?.regions.map((region) => region.key) ?? []);
}
