import { describe, expect, it } from 'vitest';
import { plainest, sameSense, tellsOf, whyFlagged } from './glosses.ts';

/**
 * These are about telling a word's meaning from a verse's. No Quranic text is
 * written here: the glosses below are English and Bangla wording, the kind a
 * word-by-word translation produces, used to check the reading pass.
 */

describe('spotting a gloss that belongs to a verse', () => {
  it('catches the tense and voice the verse had', () => {
    expect(tellsOf('has forgiven')).toContain('tense');
    expect(tellsOf('is mentioned')).toContain('tense');
    expect(tellsOf('are recited')).toContain('tense');
  });

  it('catches the subject the verse had', () => {
    expect(tellsOf('He turned')).toContain('person');
  });

  it('catches the verse’s article', () => {
    expect(tellsOf('a Quran')).toContain('article');
    expect(tellsOf('the Book')).toContain('article');
  });

  it('leaves a plain gloss alone', () => {
    for (const plain of ['servant', 'mercy', 'to write', 'mountain', 'recite']) {
      expect(tellsOf(plain)).toEqual([]);
    }
  });

  it('says why, in words an expert can act on', () => {
    expect(whyFlagged('a Quran')).toMatch(/article/i);
    expect(whyFlagged('')).toBe('');
  });
});

describe('two glosses about the same thing', () => {
  it('sees through an inflection', () => {
    expect(sameSense('are recited', 'reciting')).toBe(true);
    expect(sameSense('mentions', 'is mentioned')).toBe(true);
  });

  it('does not see through a different sense of one word', () => {
    // The حَلَّ case: one corpus lemma, two senses.
    expect(sameSense('lawful', 'on whom descends')).toBe(false);
  });

  it('calls an empty gloss no disagreement, rather than a disagreement', () => {
    expect(sameSense('', 'anything')).toBe(true);
  });
});

describe('suggesting a plainer gloss', () => {
  const candidates = [
    { meaning: 'a slave', votes: 5 },
    { meaning: 'slave', votes: 3 },
    { meaning: 'a servant', votes: 2 },
    { meaning: 'servant', votes: 1 },
  ];

  it('takes the source’s own plain wording, most agreed first', () => {
    expect(plainest(candidates)?.meaning).toBe('slave');
  });

  it('suggests nothing when every wording the source gave is contextual', () => {
    expect(plainest([{ meaning: 'has forgiven', votes: 9 }])).toBeNull();
  });

  it('follows the card’s own ayah where the sense is what strayed', () => {
    const senses = [
      { meaning: 'lawful', votes: 5 },
      { meaning: 'descend', votes: 1 },
    ];
    expect(plainest(senses, 'on whom descends')?.meaning).toBe('descend');
    // And suggests nothing rather than the popular wrong sense.
    expect(plainest([{ meaning: 'lawful', votes: 5 }], 'on whom descends')).toBeNull();
  });
});
