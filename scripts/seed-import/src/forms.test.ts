import { describe, expect, it } from 'vitest';
import { skeleton, wordIdentity, type FormIdentity } from './forms.ts';

const lemma = (buckwalter: string, tag: string, arabic: string): FormIdentity => ({
  kind: 'lemma',
  buckwalter,
  tag,
  arabic,
});
const form = (buckwalter: string, tag: string, arabic: string): FormIdentity => ({
  kind: 'form',
  buckwalter,
  tag,
  arabic,
});

const same = (a: FormIdentity, b: FormIdentity, merge = true) =>
  wordIdentity(a, merge) === wordIdentity(b, merge);

describe('the corpus lemma decides', () => {
  it('merges two parts of speech under one lemma', () => {
    // مَا is listed as a relative pronoun and as a negative. One dictionary word.
    expect(same(lemma('maA', 'REL', 'مَا'), lemma('maA', 'NEG', 'مَا'))).toBe(true);
    expect(same(lemma('<in', 'COND', 'إِن'), lemma('<in', 'NEG', 'إِن'))).toBe(true);
  });

  it('never merges different lemmas, however alike they look', () => {
    // مِن is "from" and مَن is "who": merging them would put one word's
    // sourced meaning on the other.
    expect(same(lemma('min', 'P', 'مِن'), lemma('man', 'REL', 'مَن'))).toBe(false);
    // أَن and أَنّ differ only by a shadda and are still two words.
    expect(same(lemma('>an', 'SUB', 'أَن'), lemma('>an~', 'ACC', 'أَنّ'))).toBe(false);
    expect(same(lemma('<in', 'COND', 'إِن'), lemma('>an', 'SUB', 'أَن'))).toBe(false);
  });
});

describe('entries the corpus gives no lemma for', () => {
  const humo = form('humo', 'PRON', 'هُمْ');
  const humu = form('humu', 'PRON', 'هُمُ');
  const hum = form('hum', 'PRON', 'هُم');
  const hunna = form('hun~a', 'PRON', 'هُنَّ');

  it('merges one pronoun written several ways', () => {
    expect(same(humo, humu)).toBe(true);
    expect(same(humo, hum)).toBe(true);
  });

  it('keeps different letters apart', () => {
    // هُنَّ is the feminine "they" — different letters, different word.
    expect(same(humo, hunna)).toBe(false);
  });

  it('keeps different parts of speech apart', () => {
    expect(same(form('hum', 'PRON', 'هُم'), form('hum', 'NEG', 'هُم'))).toBe(false);
  });

  it('merges nothing when merging is withheld', () => {
    // Attached prefixes and suffixes: تَ is "you" and تُ is "I", both
    // unlemmatised PRON segments spelled ت.
    const ta = form('ta', 'PRON', 'تَ');
    const tu = form('tu', 'PRON', 'تُ');
    expect(same(ta, tu, true)).toBe(true); // what the merge rule would do
    expect(same(ta, tu, false)).toBe(false); // what we actually do for them
  });
});

describe('the comparison skeleton', () => {
  it('drops marks and keeps letters', () => {
    expect(skeleton('هُمْ')).toBe('هم');
    expect(skeleton('هُمُ')).toBe('هم');
    expect(skeleton('مِن')).toBe('من');
    expect(skeleton('مَن')).toBe('من');
    expect(skeleton('رَبّ')).toBe('رب');
  });

  it('keeps hamza, which is a letter difference', () => {
    expect(skeleton('إِن')).not.toBe(skeleton('أَن'));
  });
});
