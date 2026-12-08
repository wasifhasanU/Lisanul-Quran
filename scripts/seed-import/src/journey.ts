import { anchorKeys, REGIONS, type Region } from '@lisanul/shared/regions';
import type { Entry } from './frequency.ts';

/**
 * Mapping the word list onto the journey's regions.
 *
 * The question this answers: a learner should meet the words of a place at
 * that place — the words of Cave Hira while standing in Cave Hira — but the
 * order words are taught in is not negotiable. The commonest and easiest words
 * come first, because that is what makes the Quran open up fastest, and no
 * amount of storytelling is worth teaching عَرْش before مِن.
 *
 * So the words decide when, and the places are chosen to fit (spec 3.1):
 *
 *   1. Every region opens with one lesson of its own words — five words the
 *      corpus puts in that place's anchor ayahs, the ones most particular to
 *      it. Without this a place can never teach its own vocabulary, because
 *      what makes a place distinctive is exactly what is rare: قَلَم and عَلَق
 *      belong to Cave Hira and to nowhere else, and on frequency alone they
 *      would fall hundreds of words down the path. Five is one lesson, so the
 *      path stays cut to whole lessons.
 *   2. Everything else goes in learning order — frequency first, with the
 *      particles, nouns and verbs interleaved so no stretch of the path is
 *      five particles in a row — and that order is cut into consecutive
 *      blocks, one per region. No word moves to suit a place.
 *   3. For every block and every region, weigh the words the region's anchor
 *      ayahs contain. Read from the morphology corpus, which knows which
 *      lemma stands at which position in which verse, and weighted by how
 *      particular each word is to that place: a word four places share says
 *      little about any of them. Nothing here is a guess about a word's
 *      meaning or where it stands in the Quran.
 *   4. Give each block the region that fits it best. Best pair first, then the
 *      next, until every block has its place.
 *   5. Inside a block, the region's own anchor words come first, so the place
 *      keeps being met through its own verses. The rest keep learning order.
 *
 * Cave Hira is pinned to the first block, and the word for reading opens it,
 * because the first word given was اقْرَأْ (spec 3.1).
 */

/** A word, as far as this module is concerned: where it sits and how common it is. */
export interface Placeable {
  import_key: string;
  word_type: string;
  quran_count: number;
  sort_order: number;
}

/**
 * Which regions' anchor ayahs contain which words.
 *
 * Keyed by import key, so it can be looked up against the words the dataset
 * went on to build. A word counts as present in an ayah when the corpus puts
 * that lemma there, prefixed or not: جَبَل is in وَٱلْجِبَالَ.
 */
export function anchorWords(
  entries: readonly Entry[],
  importVersion: string,
  regions: readonly Region[] = REGIONS,
): Map<string, Set<string>> {
  const regionOf = new Map<string, string[]>();
  for (const region of regions) {
    for (const key of anchorKeys(region)) {
      const list = regionOf.get(key);
      if (list) list.push(region.key);
      else regionOf.set(key, [region.key]);
    }
  }

  const found = new Map<string, Set<string>>();
  for (const entry of entries) {
    for (const occurrence of entry.occurrences) {
      const regionsHere = regionOf.get(`${occurrence.surah}:${occurrence.ayah}`);
      if (!regionsHere) continue;
      for (const regionKey of regionsHere) {
        const set = found.get(regionKey) ?? new Set<string>();
        set.add(`${importVersion}:${entry.key}`);
        found.set(regionKey, set);
      }
    }
  }
  return found;
}

/**
 * How many of the journey's places each word belongs to.
 *
 * ٱللَّه stands in nearly every region's ayahs and so tells us nothing about
 * any of them; غَار stands in one. This is the weight behind both the opening
 * lessons and the matching.
 */
export function placesPerWord(
  anchors: ReadonlyMap<string, ReadonlySet<string>>,
): Map<string, number> {
  const count = new Map<string, number>();
  for (const words of anchors.values()) {
    for (const key of words) count.set(key, (count.get(key) ?? 0) + 1);
  }
  return count;
}

/**
 * A region's own opening lesson: the words that belong to this place and
 * hardly anywhere else.
 *
 * Taken from every candidate the sources could gloss, not only from the words
 * frequency alone would have taught, because a place's own vocabulary is
 * nearly always rare. Sorted by how particular the word is to this place, and
 * then by how common it is, so the lesson is the five most characteristic
 * words of the place that a learner can also expect to meet again.
 *
 * `claimed` holds the words earlier regions have already taken, so no word
 * opens two places.
 */
export function openingWords<T extends Placeable>(
  regionKey: string,
  anchors: ReadonlyMap<string, ReadonlySet<string>>,
  places: ReadonlyMap<string, number>,
  candidates: readonly T[],
  claimed: ReadonlySet<string>,
  size: number,
): T[] {
  const mine = anchors.get(regionKey);
  if (!mine) return [];
  return candidates
    .filter((word) => mine.has(word.import_key) && !claimed.has(word.import_key))
    .sort(
      (a, b) =>
        (places.get(a.import_key) ?? 0) - (places.get(b.import_key) ?? 0) ||
        b.quran_count - a.quran_count ||
        a.sort_order - b.sort_order,
    )
    .slice(0, size);
}

/**
 * Learning order: commonest first, with the three kinds of word interleaved.
 *
 * Sorting by frequency alone bunches the particles at the front — the first
 * forty words of the Quran by count are nearly all of them — and a lesson of
 * five particles teaches a learner nothing they can picture. Three streams,
 * each in frequency order, merged proportionally: every stretch of the path
 * has something to hold on to, and each kind of word still arrives commonest
 * first.
 *
 * `openers` are placed before all of it, in the order given.
 */
export function learningOrder<T extends Placeable>(
  words: readonly T[],
  openers: readonly T[],
): T[] {
  const first = new Set(openers.map((word) => word.import_key));
  const rest = words.filter((word) => !first.has(word.import_key));

  const byFrequency = (a: T, b: T) => b.quran_count - a.quran_count || a.sort_order - b.sort_order;
  const ofType = (...types: string[]) =>
    rest.filter((word) => types.includes(word.word_type)).sort(byFrequency);

  const streams = [ofType('particle', 'pronoun'), ofType('noun', 'other'), ofType('verb')];
  return [...openers, ...interleave(streams)];
}

/**
 * Several ordered streams merged so none of them bunches up: at every step the
 * stream that is furthest behind, as a share of its own length, goes next. The
 * streams all run out together and each keeps its own order.
 */
export function interleave<T>(streams: ReadonlyArray<readonly T[]>): T[] {
  const cursors = streams.map(() => 0);
  const total = streams.reduce((sum, stream) => sum + stream.length, 0);
  const out: T[] = [];

  while (out.length < total) {
    let pick = -1;
    let furthestBehind = Infinity;
    for (let index = 0; index < streams.length; index++) {
      const stream = streams[index]!;
      if (cursors[index]! >= stream.length) continue;
      const progress = cursors[index]! / stream.length;
      if (progress < furthestBehind) {
        furthestBehind = progress;
        pick = index;
      }
    }
    if (pick < 0) break;
    out.push(streams[pick]![cursors[pick]!]!);
    cursors[pick]! += 1;
  }
  return out;
}

/**
 * How long each region's stretch of the path is.
 *
 * Every block is a whole number of lessons, so a lesson never straddles two
 * places, and the longer blocks come first — the early regions carry the
 * words a learner is likeliest to reach.
 */
export function blockSizes(total: number, regions: number, lesson: number): number[] {
  if (regions <= 0) return [];
  const lessons = Math.floor(total / lesson);
  const each = Math.floor(lessons / regions);
  const extra = lessons % regions;
  const sizes = Array.from(
    { length: regions },
    (_, index) => (each + (index < extra ? 1 : 0)) * lesson,
  );
  // Whatever is left over after whole lessons joins the last block rather than
  // being dropped: every taught word belongs somewhere.
  sizes[regions - 1]! += total - lessons * lesson;
  return sizes;
}

export interface Fit {
  regionKey: string;
  /** Index of the block, from 0. */
  block: number;
  /** How many of the region's anchor words this block teaches. */
  matched: number;
  /** Of the region's anchor words that the course teaches at all. */
  available: number;
  /**
   * The matched words' weight as a share of the region's whole anchor weight,
   * where a word counts for 1/(the number of places it belongs to). 0 when the
   * course teaches none of them.
   */
  share: number;
}

/**
 * Which place goes with which stretch of the path.
 *
 * Scored as the share of a region's teachable anchor vocabulary a block holds,
 * each word weighted by how particular it is to that place. Two things fall
 * out of that: a region anchored to twenty-five ayahs cannot win every block
 * simply by naming more words, and the words that decide the match are the
 * ones that actually say something about the place. Best pair first; ties break
 * towards the earlier block and the region's default order, so the result is
 * the same every run.
 */
export function fitRegions(
  blocks: ReadonlyArray<ReadonlyArray<Placeable>>,
  anchors: ReadonlyMap<string, ReadonlySet<string>>,
  regions: readonly Region[] = REGIONS,
  pinned: ReadonlyMap<number, string> = new Map(),
  /** Every word the course teaches, where that is more than the blocks hold. */
  course: ReadonlyArray<Placeable> = blocks.flat(),
): Fit[] {
  const taught = new Set(course.map((word) => word.import_key));
  const places = placesPerWord(anchors);
  const weigh = (key: string) => 1 / Math.max(places.get(key) ?? 1, 1);

  const available = new Map<string, number>();
  const weight = new Map<string, number>();
  for (const region of regions) {
    const words = [...(anchors.get(region.key) ?? new Set<string>())].filter((key) =>
      taught.has(key),
    );
    available.set(region.key, words.length);
    weight.set(
      region.key,
      words.reduce((sum, key) => sum + weigh(key), 0),
    );
  }

  const score = (block: number, regionKey: string): Fit => {
    const words = anchors.get(regionKey) ?? new Set<string>();
    const mine = blocks[block]!.filter((word) => words.has(word.import_key));
    const carried = mine.reduce((sum, word) => sum + weigh(word.import_key), 0);
    const whole = weight.get(regionKey) ?? 0;
    return {
      regionKey,
      block,
      matched: mine.length,
      available: available.get(regionKey) ?? 0,
      share: whole > 0 ? carried / whole : 0,
    };
  };

  const order = new Map(regions.map((region, index) => [region.key, index]));
  const openBlocks = new Set(blocks.map((_, index) => index));
  const openRegions = new Set(regions.map((region) => region.key));
  const chosen: Fit[] = [];

  // A pinned region takes its block before anything else is weighed.
  for (const [block, regionKey] of pinned) {
    if (!openBlocks.has(block) || !openRegions.has(regionKey)) continue;
    chosen.push(score(block, regionKey));
    openBlocks.delete(block);
    openRegions.delete(regionKey);
  }

  while (openBlocks.size > 0 && openRegions.size > 0) {
    let best: Fit | null = null;
    for (const block of openBlocks) {
      for (const regionKey of openRegions) {
        const fit = score(block, regionKey);
        if (
          best === null ||
          fit.share > best.share ||
          (fit.share === best.share &&
            (fit.matched > best.matched ||
              (fit.matched === best.matched &&
                (fit.block < best.block ||
                  (fit.block === best.block &&
                    order.get(fit.regionKey)! < order.get(best.regionKey)!)))))
        ) {
          best = fit;
        }
      }
    }
    if (!best) break;
    chosen.push(best);
    openBlocks.delete(best.block);
    openRegions.delete(best.regionKey);
  }

  return chosen.sort((a, b) => a.block - b.block);
}

/** The words of one block, with the region's own anchor words at the front. */
export function anchorsFirst<T extends Placeable>(
  block: readonly T[],
  anchored: ReadonlySet<string>,
  keepFirst: ReadonlySet<string> = new Set(),
): T[] {
  const pinned = block.filter((word) => keepFirst.has(word.import_key));
  const rest = block.filter((word) => !keepFirst.has(word.import_key));
  return [
    ...pinned,
    ...rest.filter((word) => anchored.has(word.import_key)),
    ...rest.filter((word) => !anchored.has(word.import_key)),
  ];
}
