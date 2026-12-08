import type { Hero } from '@lisanul/shared';
import type { Language } from '../data/types.ts';

/**
 * What a hero's row and page say, in the language being learned.
 *
 * Reading only: every one of these is an expert's writing, published in the
 * portal. Nothing here writes, completes or tidies a word of it, and an empty
 * field stays empty for the screen to say so plainly (CLAUDE.md rule 1).
 */

export function heroName(hero: Hero, language: Language): string {
  return (language === 'bn' ? hero.name_bn : hero.name_en).trim();
}

export function heroEra(hero: Hero, language: Language): string {
  return (language === 'bn' ? hero.era_bn : hero.era_en).trim();
}

export function heroBecause(hero: Hero, language: Language): string {
  return (language === 'bn' ? hero.because_bn : hero.because_en).trim();
}

export function heroBody(hero: Hero, language: Language): string {
  return (language === 'bn' ? hero.body_bn : hero.body_en).trim();
}
