import type { Feeling, FeelingCard, PublishedStory } from '@lisanul/shared';
import { LESSONS_PER_MILESTONE } from './path.ts';
import type { Language } from '../data/types.ts';

/**
 * The Stories Library and the Feelings Jar, as the learner app reads them.
 *
 * Nothing here writes a word of either. These are the rules around the
 * writing: which story a learner has reached, what a story looks like broken
 * into paragraphs, and which card a feeling opens. Everything readable comes
 * from an expert, published (CLAUDE.md rule 1).
 */

export interface ShelvedStory {
  story: PublishedStory;
  title: string;
  blurb: string;
  /** The lesson it opens at. Zero when it is open from the start. */
  opensAt: number;
  /** False until the learner has walked that far. */
  unlocked: boolean;
}

/**
 * The shelf: every published story, in order, with the ones still ahead
 * shown as what they are.
 *
 * One story a milestone, in the order the stories themselves are in: the
 * first opens at lesson ten, the second at twenty, and so on. A locked story
 * is not hidden — a learner can see there is something further along before
 * they get there, which is the pull — but not read it yet.
 */
export function shelve(
  stories: readonly PublishedStory[],
  /** How many lessons of the path are behind the learner. */
  walked: number,
  language: Language,
): ShelvedStory[] {
  const bn = language === 'bn';

  return [...stories]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((story, index) => {
      const opensAt = (index + 1) * LESSONS_PER_MILESTONE;
      return {
        story,
        title: (bn ? story.title_bn : story.title_en).trim(),
        blurb: (bn ? story.blurb_bn : story.blurb_en).trim(),
        opensAt,
        unlocked: walked >= opensAt,
      };
    });
}

/** A story's paragraphs, in the language being learned. */
export function paragraphs(story: PublishedStory, language: Language): string[] {
  const body = language === 'bn' ? story.body_bn : story.body_en;
  return body
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** True when there is nothing to read in this language yet. */
export function unwritten(story: PublishedStory, language: Language): boolean {
  return paragraphs(story, language).length === 0;
}

// ---------------------------------------------------------------------------
// The Feelings Jar
// ---------------------------------------------------------------------------

export interface JarFeeling {
  feeling: Feeling;
  label: string;
  /** How many cards are published behind it. Zero is shown honestly. */
  cards: number;
}

/** The words on the jar, with what is behind each of them. */
export function jar(
  feelings: readonly Feeling[],
  cards: readonly FeelingCard[],
  language: Language,
): JarFeeling[] {
  return [...feelings]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((feeling) => ({
      feeling,
      label: language === 'bn' ? feeling.label_bn : feeling.label_en,
      cards: cards.filter((card) => card.feeling === feeling.key).length,
    }));
}

/**
 * Which card a tap on the jar opens.
 *
 * Not at random every time: the same feeling on the same day opens the same
 * card, so a learner who taps twice is not handed a different answer to the
 * same question. The day moves it on.
 */
export function cardFor(
  cards: readonly FeelingCard[],
  feeling: string,
  day: string,
): FeelingCard | null {
  const mine = cards
    .filter((card) => card.feeling === feeling)
    .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
  if (mine.length === 0) return null;
  return mine[dayNumber(day) % mine.length] ?? null;
}

/** A stable number for a local date, so the same day picks the same card. */
function dayNumber(day: string): number {
  let total = 0;
  for (const character of day) total = (total * 31 + character.charCodeAt(0)) % 100_000;
  return total;
}

/** What a card says, in the language being learned. */
export function cardText(
  card: FeelingCard,
  language: Language,
): { translation: string; lesson: string; comfort: string } {
  const bn = language === 'bn';
  return {
    translation: (bn ? card.translation_bn : card.translation_en).trim(),
    lesson: (bn ? card.lesson_bn : card.lesson_en).trim(),
    comfort: (bn ? card.comfort_bn : card.comfort_en).trim(),
  };
}
