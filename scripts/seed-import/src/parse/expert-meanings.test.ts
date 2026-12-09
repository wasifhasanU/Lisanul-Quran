import { describe, expect, it } from 'vitest';
import { loadExpertMeanings, sameWording } from './expert-meanings.ts';

describe('an expert’s wording against the source’s', () => {
  it('treats a dropped English article as the same wording', () => {
    expect(sameWording('servant', 'a servant')).toBe(true);
    expect(sameWording('Quran', 'a Quran')).toBe(true);
    expect(sameWording('slave', 'A slave')).toBe(true);
  });

  it('treats a different word as a different wording', () => {
    expect(sameWording('servant', 'a slave')).toBe(false);
    expect(sameWording('servant', 'servants')).toBe(false);
  });
});

describe('what the project has settled', () => {
  const settled = loadExpertMeanings();

  it('reads every decision with a source for it', () => {
    for (const [key, decision] of settled.byWord) {
      expect(key).toMatch(/^seed-v1:/);
      expect(decision.decided).not.toBe('');
      expect(decision.because).not.toBe('');
      // Every wording recorded says where it came from.
      if (decision.meaning_en) expect(decision.taken_from.meaning_en).toBeTruthy();
      if (decision.meaning_bn) expect(decision.taken_from.meaning_bn).toBeTruthy();
    }
  });
});
