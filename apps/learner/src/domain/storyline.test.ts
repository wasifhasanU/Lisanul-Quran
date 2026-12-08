import { describe, expect, it } from 'vitest';
import type { PublishedChapter } from '@lisanul/shared';
import {
  chapterOpenedBy,
  ending,
  journeyFinished,
  scene,
  shelveChapters,
  unwrittenScene,
} from './storyline.ts';
import type { RegionPlan } from './journey.ts';

/**
 * The rules around Hudhud's story, with none of it written.
 *
 * The fixtures say "A chapter." because no part of the story is written here —
 * these stand in for an expert's writing, and no Quranic text appears in this
 * file (CLAUDE.md rule 1).
 */

const chapter = (patch: Partial<PublishedChapter> = {}): PublishedChapter =>
  ({
    id: patch.slug ?? 'one',
    slug: 'one',
    number: 1,
    region: null,
    is_ending: false,
    title_en: 'A chapter',
    title_bn: 'একটি অধ্যায়',
    body_en: 'He set out.\n\nHe arrived.',
    body_bn: 'তিনি রওনা হলেন।',
    status: 'published',
    sources: {},
    ...patch,
  }) as unknown as PublishedChapter;

const region = (key: string, state: RegionPlan['state']): RegionPlan =>
  ({ key, state, lessons: [], number: 1, name: key, about: '' }) as unknown as RegionPlan;

describe('how far along the journey is', () => {
  it('is finished only when every place is behind them', () => {
    expect(journeyFinished([region('a', 'done'), region('b', 'done')])).toBe(true);
    expect(journeyFinished([region('a', 'done'), region('b', 'current')])).toBe(false);
  });

  it('is not finished before it has started', () => {
    expect(journeyFinished([])).toBe(false);
  });
});

describe('the shelf of chapters', () => {
  const journey = [region('hira', 'done'), region('nile', 'current'), region('tur', 'locked')];

  it('opens a chapter once its place is behind them', () => {
    const shelved = shelveChapters([chapter({ slug: 'hira', region: 'hira' })], journey, 'en');
    expect(shelved[0]!.open).toBe(true);
    expect(shelved[0]!.title).toBe('A chapter');
  });

  it('keeps a chapter sealed while its place is still being walked', () => {
    const shelved = shelveChapters([chapter({ slug: 'nile', region: 'nile' })], journey, 'en');
    expect(shelved[0]!.open).toBe(false);
  });

  it('keeps the title back with the scene, because a title gives it away', () => {
    const shelved = shelveChapters([chapter({ slug: 'tur', region: 'tur' })], journey, 'en');
    expect(shelved[0]!.title).toBe('');
  });

  it('leaves the opening scene open from the start', () => {
    expect(shelveChapters([chapter()], journey, 'en')[0]!.open).toBe(true);
  });

  it('reads the title in the language being learned', () => {
    expect(shelveChapters([chapter()], journey, 'bn')[0]!.title).toBe('একটি অধ্যায়');
  });

  it('puts the chapters in the order of the story', () => {
    const shelved = shelveChapters(
      [chapter({ slug: 'second', number: 2 }), chapter({ slug: 'first', number: 1 })],
      journey,
      'en',
    );
    expect(shelved.map((one) => one.chapter.slug)).toEqual(['first', 'second']);
  });

  it('has nothing to shelve until something is published', () => {
    expect(shelveChapters([], journey, 'en')).toEqual([]);
  });
});

describe('the ending', () => {
  const last = chapter({ slug: 'ending', number: 9, is_ending: true, region: 'tur' });

  it('stays sealed while any place is still ahead', () => {
    const journey = [region('hira', 'done'), region('tur', 'current')];
    expect(shelveChapters([last], journey, 'en')[0]!.open).toBe(false);
    expect(ending([last], journey)).toBeNull();
  });

  it('opens when the whole journey is walked', () => {
    const journey = [region('hira', 'done'), region('tur', 'done')];
    expect(shelveChapters([last], journey, 'en')[0]!.open).toBe(true);
    expect(ending([last], journey)?.slug).toBe('ending');
  });

  it('is not given away by finishing the place it hangs on', () => {
    // The last region is done, but an earlier one was never finished.
    const journey = [region('hira', 'current'), region('tur', 'done')];
    expect(chapterOpenedBy([last], 'tur', journey)).toBeNull();
  });

  it('is nothing at all while nobody has written one', () => {
    expect(ending([], [region('a', 'done')])).toBeNull();
  });
});

describe('what finishing a place opens', () => {
  const journey = [region('hira', 'done'), region('nile', 'current')];

  it('hands over the chapter that place opens', () => {
    const chapters = [chapter({ slug: 'hira', region: 'hira' })];
    expect(chapterOpenedBy(chapters, 'hira', journey)?.slug).toBe('hira');
  });

  it('hands over nothing where no chapter is attached', () => {
    expect(chapterOpenedBy([chapter()], 'hira', journey)).toBeNull();
  });
});

describe('reading a chapter', () => {
  it('breaks the scene where the writer left a blank line', () => {
    expect(scene(chapter(), 'en')).toEqual(['He set out.', 'He arrived.']);
  });

  it('says plainly when it has not been written in this language yet', () => {
    expect(unwrittenScene(chapter({ body_bn: '' }), 'bn')).toBe(true);
    expect(unwrittenScene(chapter(), 'en')).toBe(false);
  });
});
