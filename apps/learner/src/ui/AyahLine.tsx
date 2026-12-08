import { citeAyah } from '../domain/citation.ts';
import { litTokens, type GiftAyah } from '../domain/gifts.ts';
import { useApp } from '../store/app.tsx';
import type { Language, LearnerWord } from '../data/types.ts';

/**
 * An ayah inside something being read — a story, or a feelings card.
 *
 * The text is exactly as it is stored, with its full harakat, in the Quran
 * font: nothing here edits, re-spaces or re-points a letter (CLAUDE.md rules
 * 1 and 3). The words the learner already knows are lit in gold, which is the
 * whole quiet point of the thing: you open a story and find your own words in
 * it.
 *
 * Only words that are known for certain are lit — a wrongly lit word would
 * teach something untrue (see `litTokens`).
 */
export function AyahLine({
  ayah,
  words,
  language,
  translation,
  className = '',
}: {
  ayah: GiftAyah;
  /** The learner's own words. Whichever appear here are lit. */
  words: readonly LearnerWord[];
  language: Language;
  /** The translation an expert recorded, when there is one in this language. */
  translation?: string | null;
  className?: string;
}) {
  const { surahs } = useApp();
  const { tokens, lit } = litTokens(ayah, words);
  const citation = citeAyah(surahs.get(ayah.surah), ayah.surah, ayah.ayah, language);
  const shown = translation?.trim() ?? '';

  return (
    <figure
      data-testid="ayah-line"
      className={`rounded-2xl border border-gold/25 bg-gold-soft/25 px-4 py-5 ${className}`}
    >
      <p
        lang="ar"
        dir="rtl"
        className="font-quran text-center text-[1.35rem]"
        style={{ lineHeight: 2.15 }}
      >
        {tokens.map((token, index) => (
          // Lit, not boxed: a block behind the word would cut across the
          // harakat, so a known word is simply written in gold.
          <span key={index} className={lit.has(index) ? 'font-semibold text-gold' : undefined}>
            {token}
            {index < tokens.length - 1 ? ' ' : ''}
          </span>
        ))}
      </p>

      {shown && <p className="mt-4 text-center text-sm leading-relaxed">{shown}</p>}

      <figcaption className="mt-3 text-center text-[11px] text-muted">{citation}</figcaption>
    </figure>
  );
}

/** The one line that explains the gold, shown once per screen. */
export function LitNote({ language }: { language: Language }) {
  return (
    <p className="text-center text-[11px] text-muted">
      {language === 'bn'
        ? 'সোনালি শব্দগুলো আপনার শেখা শব্দ।'
        : 'The words in gold are words you have learned.'}
    </p>
  );
}
