import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import { rootBook, wordsInFamilies } from './roots.ts';

/**
 * The root book.
 *
 * A page opens when the learner meets a word of that family, and what is not
 * met yet stays an empty slot rather than being shown early. A root no source
 * gave is never invented: those words are counted aside.
 */

function word(id: string, root: string | null, sortOrder: number): LearnerWord {
  return { ...FIXTURE_WORDS[0]!, examples: [], id, root, sort_order: sortOrder };
}

const WORDS = [
  word('kitab', 'كتب', 1),
  word('kataba', 'كتب', 5),
  word('kutub', 'كتب', 9),
  word('rabb', 'ربب', 2),
  word('qalam', 'قلم', 3),
  word('nothing', null, 4),
];

describe('the root book', () => {
  it('opens a page where a word of the family has been met', () => {
    const book = rootBook(WORDS, new Set(['kitab']));
    expect(book.met.map((family) => family.root)).toEqual(['كتب']);
    expect(book.met[0]!.learned).toBe(1);
  });

  it('keeps the whole family on the page, in the order it is taught', () => {
    const book = rootBook(WORDS, new Set(['kataba']));
    expect(book.met[0]!.words.map((one) => one.word.id)).toEqual(['kitab', 'kataba', 'kutub']);
    expect(book.met[0]!.words.map((one) => one.met)).toEqual([false, true, false]);
  });

  it('counts the families the journey has not reached, without listing them', () => {
    const book = rootBook(WORDS, new Set(['kitab']));
    // ربب and قلم are waiting; nothing about them is returned.
    expect(book.waiting).toBe(2);
  });

  it('puts the fullest page first', () => {
    const book = rootBook(WORDS, new Set(['kitab', 'kataba', 'rabb']));
    expect(book.met.map((family) => family.root)).toEqual(['كتب', 'ربب']);
  });

  it('counts a word met whose root no source has recorded', () => {
    const book = rootBook(WORDS, new Set(['nothing']));
    expect(book.rootless).toBe(1);
    expect(book.met).toEqual([]);
  });

  it('ignores a root that is only whitespace, exactly like none at all', () => {
    const book = rootBook([word('blank', '   ', 1)], new Set(['blank']));
    expect(book.met).toEqual([]);
    expect(book.rootless).toBe(1);
  });

  it('counts the words met across every open page', () => {
    const book = rootBook(WORDS, new Set(['kitab', 'kutub', 'qalam']));
    expect(wordsInFamilies(book.met)).toBe(3);
  });

  it('is empty, not broken, before anything is learned', () => {
    expect(rootBook(WORDS, new Set())).toEqual({ met: [], waiting: 3, rootless: 0 });
  });
});
