import { Hudhud } from './hudhud/Hudhud.tsx';
import type { Hero } from '@lisanul/shared';
import { heroBecause, heroBody, heroEra, heroName } from './heroText.ts';
import type { Language } from '../data/types.ts';

/**
 * "You remind me of…" (spec 3.6).
 *
 * Shown rarely, which is the whole of its value: once a week at the very most,
 * and only after something genuinely worth marking (see `domain/heroes.ts`).
 *
 * Every word about the person — their name, when they lived, the line Hudhud
 * says and the story behind it — is written by an expert in the portal and
 * published there. This file writes none of it (CLAUDE.md rule 1); it is the
 * frame the writing is shown in.
 */

/** The moment itself, on the night sky at the end of a lesson. */
export function HeroMoment({
  hero,
  language,
  onRead,
}: {
  hero: Hero;
  language: Language;
  onRead: () => void;
}) {
  const bn = language === 'bn';

  return (
    <section className="mt-10 w-full max-w-xs text-center" data-testid="hero-moment">
      <p className="eyebrow text-[10px] text-[color:var(--gold)]">
        {bn ? 'আপনাকে দেখে মনে পড়ল…' : 'You remind me of…'}
      </p>
      <Hudhud act="think" size={76} className="mx-auto mt-3" />

      <p className="mt-3 text-sm leading-relaxed text-[color:var(--paper-bg)]">
        {heroBecause(hero, language)}
      </p>
      <p className="mt-3 font-display text-lg text-[color:var(--gold)]">
        {heroName(hero, language)}
      </p>
      {heroEra(hero, language) && (
        <p className="mt-1 text-[11px] text-[color:var(--night-muted)]">
          {heroEra(hero, language)}
        </p>
      )}

      {heroBody(hero, language) && (
        <button
          type="button"
          onClick={onRead}
          data-testid="read-hero"
          className="mt-5 min-h-11 rounded-full border border-[color:var(--gold)]/50 px-5 py-2 text-sm text-[color:var(--paper-bg)]"
        >
          {bn ? 'তাঁর গল্প পড়ুন' : 'Read their story'}
        </button>
      )}
    </section>
  );
}
