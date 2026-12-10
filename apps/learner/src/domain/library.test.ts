import { describe, expect, it } from 'vitest';
import type { Feeling, FeelingCard, PublishedStory } from '@lisanul/shared';
import { cardFor, cardText, jar, paragraphs, shelve, unwritten } from './library.ts';

/**
 * The library's rules, with nothing written in it.
 *
 * The fixtures below say "A story." and "Sad." because no content in this app
 * is written here — these stand in for an expert's writing, and no Quranic
 * text appears in this file (CLAUDE.md rule 1).
 */

const story = (patch: Partial<PublishedStory> = {}): PublishedStory =>
  ({
    id: patch.slug ?? 'one',
    slug: 'one',
    title_en: 'A story',
    title_bn: 'একটি গল্প',
    blurb_en: 'One line.',
    blurb_bn: 'এক লাইন।',
    body_en: 'First.\n\nSecond.',
    body_bn: 'প্রথম।',
    minutes: 3,
    region: null,
    sort_order: 1,
    status: 'published',
    story_ayahs: [],
    sources: {},
    ...patch,
  }) as unknown as PublishedStory;



const feeling = (key: string, order: number, heavy = false): Feeling =>
  ({
    key,
    label_en: key,
    label_bn: key,
    heavy,
    sort_order: order,
  }) as unknown as Feeling;

const card = (id: string, forFeeling: string, order = 1): FeelingCard =>
  ({
    id,
    feeling: forFeeling,
    surah: 94,
    ayah: 5,
    arabic_text: '…',
    translation_en: 'A meaning.',
    translation_bn: 'একটি অর্থ।',
    lesson_en: 'A lesson.',
    lesson_bn: 'একটি শিক্ষা।',
    comfort_en: 'Something kind.',
    comfort_bn: 'ভালো কিছু।',
    sort_order: order,
    status: 'published',
    sources: {},
  }) as unknown as FeelingCard;

describe('the shelf', () => {
  const twenty = 20;

  it('opens a story once the learner has walked as far as it sits', () => {
    // One story a milestone, in the stories' own order: the first at lesson
    // ten, the second at twenty.
    const shelved = shelve([story({ slug: 'first' }), story({ slug: 'second', sort_order: 2 })], twenty, 'en');
    expect(shelved.map((one) => one.unlocked)).toEqual([true, true]);
    expect(shelved.map((one) => one.opensAt)).toEqual([10, 20]);
  });

  it('shows a story that is still ahead, without letting it be read', () => {
    const shelved = shelve(
      [story({ slug: 'first' }), story({ slug: 'second', sort_order: 2 })],
      10,
      'en',
    );
    expect(shelved.map((one) => one.unlocked)).toEqual([true, false]);
    expect(shelved[1]!.title).toBe('A story');
  });

  it('opens nothing at all before the first milestone', () => {
    expect(shelve([story()], 9, 'en')[0]!.unlocked).toBe(false);
  });

  it('shelves the stories in their own order, whatever order they arrive in', () => {
    const shelved = shelve(
      [story({ slug: 'third', sort_order: 3 }), story({ slug: 'first', sort_order: 1 })],
      twenty,
      'en',
    );
    expect(shelved.map((one) => one.story.slug)).toEqual(['first', 'third']);
  });

  it('reads the title in the language being learned', () => {
    expect(shelve([story()], twenty, 'bn')[0]!.title).toBe('একটি গল্প');
  });

  it('has nothing to shelve until something is published', () => {
    expect(shelve([], twenty, 'en')).toEqual([]);
  });
});

describe('reading a story', () => {
  it('breaks it where the writer left a blank line', () => {
    expect(paragraphs(story(), 'en')).toEqual(['First.', 'Second.']);
  });

  it('says plainly when it has not been written in this language yet', () => {
    expect(unwritten(story({ body_bn: '' }), 'bn')).toBe(true);
    expect(unwritten(story(), 'en')).toBe(false);
  });
});

describe('the jar', () => {
  const feelings = [feeling('sad', 1, true), feeling('happy', 2)];

  it('is always open, whatever is behind it', () => {
    const open = jar(feelings, [], 'en');
    expect(open.map((one) => one.feeling.key)).toEqual(['sad', 'happy']);
    expect(open[0]!.cards).toBe(0);
  });

  it('counts the cards behind each feeling', () => {
    const open = jar(feelings, [card('a', 'sad'), card('b', 'sad'), card('c', 'happy')], 'en');
    expect(open[0]!.cards).toBe(2);
    expect(open[1]!.cards).toBe(1);
  });

  it('marks the heavy feelings, which the card then speaks to gently', () => {
    expect(jar(feelings, [], 'en')[0]!.feeling.heavy).toBe(true);
  });
});

describe('what a feeling opens', () => {
  const cards = [card('a', 'sad', 1), card('b', 'sad', 2), card('c', 'happy')];

  it('opens the same card twice on the same day', () => {
    const first = cardFor(cards, 'sad', '2026-12-09');
    expect(cardFor(cards, 'sad', '2026-12-09')).toBe(first);
  });

  it('opens a card of the right feeling', () => {
    expect(cardFor(cards, 'happy', '2026-12-09')?.id).toBe('c');
  });

  it('has nothing to open when nothing is published', () => {
    expect(cardFor([], 'sad', '2026-12-09')).toBeNull();
    expect(cardFor(cards, 'lonely', '2026-12-09')).toBeNull();
  });

  it('comes round to the other cards on other days', () => {
    const days = ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
    const seen = new Set(days.map((day) => cardFor(cards, 'sad', day)?.id));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('reads the card in the language being learned', () => {
    expect(cardText(cards[0]!, 'bn').lesson).toBe('একটি শিক্ষা।');
    expect(cardText(cards[0]!, 'en').comfort).toBe('Something kind.');
  });
});
