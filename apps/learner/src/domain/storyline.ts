import type { PublishedChapter } from '@lisanul/shared';
import type { RegionPlan } from './journey.ts';
import type { Language } from '../data/types.ts';

/**
 * Hudhud's journey, a chapter at a time (spec 3.2).
 *
 * The learner is travelling with him: each place on the path, once it is
 * finished, opens the next scene of his own story. The ending stays sealed
 * until the whole journey is walked — the one thing in the app genuinely kept
 * back, and the reason the last region is worth reaching.
 *
 * Not a word of the story is written here. These are the rules around the
 * writing: which chapter is open, which is still sealed, and what a chapter
 * reads like broken into paragraphs. Everything readable comes from an expert,
 * published (CLAUDE.md rule 1). With nothing published there are no chapters,
 * and the shelf says so plainly.
 */

export interface ShelvedChapter {
  chapter: PublishedChapter;
  title: string;
  /** The place that opens it, or null when it is open from the start. */
  region: string | null;
  /** False while it is still sealed. */
  open: boolean;
  /** The ending, which is sealed by the whole journey rather than one place. */
  ending: boolean;
}

/**
 * Whether the learner has walked the whole path.
 *
 * Every place finished, and there has to be a path at all: an empty journey is
 * not a finished one, or the ending would be given away to somebody who has
 * not started.
 */
export function journeyFinished(journey: readonly RegionPlan[]): boolean {
  return journey.length > 0 && journey.every((region) => region.state === 'done');
}

/** Whether a place has been finished, by key. */
function finishedPlaces(journey: readonly RegionPlan[]): Set<string> {
  return new Set(
    journey.filter((region) => region.state === 'done').map((region) => region.key),
  );
}

/**
 * The chapters, in the order of the story, with the sealed ones shown as what
 * they are.
 *
 * A sealed chapter is not hidden: knowing there is more of Hudhud's story
 * ahead is the pull. Its title is kept back with it, though — a title gives
 * the scene away, and the ending's title most of all.
 */
export function shelveChapters(
  chapters: readonly PublishedChapter[],
  journey: readonly RegionPlan[],
  language: Language,
): ShelvedChapter[] {
  const finished = finishedPlaces(journey);
  const whole = journeyFinished(journey);

  return [...chapters]
    .sort((a, b) => a.number - b.number)
    .map((chapter) => {
      const open = chapter.is_ending
        ? whole
        : chapter.region === null || finished.has(chapter.region);

      return {
        chapter,
        title: open ? (language === 'bn' ? chapter.title_bn : chapter.title_en).trim() : '',
        region: chapter.region,
        open,
        ending: chapter.is_ending,
      };
    });
}

/**
 * The chapter that finishing this place has just opened, if any.
 *
 * Called at the moment a region is left behind, so the scene arrives as part
 * of the journey rather than waiting to be found on a shelf. The ending is
 * never returned here unless the journey really is over.
 */
export function chapterOpenedBy(
  chapters: readonly PublishedChapter[],
  region: string,
  journey: readonly RegionPlan[],
): PublishedChapter | null {
  const opened = chapters.find((chapter) => chapter.region === region) ?? null;
  if (!opened) return null;
  if (opened.is_ending && !journeyFinished(journey)) return null;
  return opened;
}

/**
 * The ending, once it is earned. Null every other time, which is nearly
 * always, and null too while nobody has written it.
 */
export function ending(
  chapters: readonly PublishedChapter[],
  journey: readonly RegionPlan[],
): PublishedChapter | null {
  if (!journeyFinished(journey)) return null;
  return chapters.find((chapter) => chapter.is_ending) ?? null;
}

/** A chapter's paragraphs, in the language being learned. */
export function scene(chapter: PublishedChapter, language: Language): string[] {
  const body = language === 'bn' ? chapter.body_bn : chapter.body_en;
  return body
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** True when there is nothing to read in this language yet. */
export function unwrittenScene(chapter: PublishedChapter, language: Language): boolean {
  return scene(chapter, language).length === 0;
}
