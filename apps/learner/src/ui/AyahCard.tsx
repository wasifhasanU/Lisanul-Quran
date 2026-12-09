import { useApp } from '../store/app.tsx';
import { citeAyah } from '../domain/citation.ts';
import { litTokens, type GiftAyah } from '../domain/gifts.ts';
import { APP_NAME } from '../copy.ts';
import { Khatam } from './Khatam.tsx';
import type { LearnerWord } from '../data/types.ts';
import type { Language } from '../data/types.ts';

/**
 * An ayah card: the gift of the Quran this app actually gives.
 *
 * Square, so it can be shared as it is (spec 3.3). The ayah is the ayah that
 * was already stored against one of the words of the lesson, written exactly
 * as it is stored, with its full harakat, in the Quran font — nothing here
 * edits, re-spaces or re-points a single letter (CLAUDE.md rules 1 and 3).
 *
 * The words the learner has just met are lit in gold. Everything else stays
 * ivory, including a word we cannot be sure of: a card that lit the wrong word
 * would teach something untrue, so the rule is to light only what is known
 * (see `litTokens`).
 */
export function AyahCard({
  ayah,
  words,
  language,
  mark = true,
  dedication,
  className = '',
}: {
  ayah: GiftAyah;
  /** The words to light up — the ones the lesson taught. */
  words: readonly LearnerWord[];
  language: Language;
  /** The small Lisanul Quran mark at the foot of the card. */
  mark?: boolean;
  /**
   * Who the card is for, on a card being given away (spec 3.3). Written above
   * the ayah, the way a name is written inside the cover of a book.
   */
  dedication?: string;
  className?: string;
}) {
  const { surahs } = useApp();
  const { tokens, lit } = litTokens(ayah, words);
  const citation = citeAyah(surahs.get(ayah.surah), ayah.surah, ayah.ayah, language);

  // A card is a picture: everything on it is sized against the card's own
  // width, so the same card reads right as a thumbnail in the vault, full
  // width on a screen, and 1080px wide when it is shared. A long ayah is set
  // smaller rather than being allowed to run over the edge.
  const ayahSize = tokens.length > 16 ? 5 : tokens.length > 9 ? 6.4 : 8.2;

  return (
    <figure
      data-testid="ayah-card"
      className={`tone-dark relative aspect-square w-full overflow-hidden rounded-3xl ${className}`}
      style={{ background: 'var(--night-bg)', containerType: 'inline-size' }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 50% -10%, var(--night-glow) 0%, transparent 62%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute rounded-[6cqw] border"
        style={{
          inset: '3.5cqw',
          borderColor: 'color-mix(in srgb, var(--gold) 34%, transparent)',
        }}
      />

      <div
        className="relative flex h-full flex-col items-center justify-between"
        style={{ padding: '8cqw 7cqw' }}
      >
        <div className="flex flex-col items-center" style={{ gap: '2.5cqw' }}>
          <div style={{ width: '7cqw', aspectRatio: '1' }}>
            <Khatam size="100%" stroke="var(--gold)" strokeWidth={5} fill="none" />
          </div>
          {dedication && (
            <p
              data-testid="card-dedication"
              className="font-display text-center text-[color:var(--gold)]"
              style={{ fontSize: '4.6cqw' }}
            >
              {dedication}
            </p>
          )}
        </div>

        <p
          lang="ar"
          dir="rtl"
          className="font-quran min-h-0 flex-1 content-center overflow-hidden text-center text-[color:var(--paper-bg)]"
          style={{ fontSize: `${ayahSize}cqw`, lineHeight: 2.1 }}
        >
          {tokens.map((token, index) => (
            <span
              key={index}
              className={lit.has(index) ? 'text-[color:var(--gold)]' : undefined}
              // Lit, not boxed: a block behind the word would cut across the
              // harakat. The word is simply the one giving off light.
              style={
                lit.has(index) ? { textShadow: '0 0 0.9em rgba(217,184,102,0.55)' } : undefined
              }
            >
              {token}
              {index < tokens.length - 1 ? ' ' : ''}
            </span>
          ))}
        </p>

        <figcaption className="text-center">
          <p
            className="font-display tracking-wide text-[color:var(--gold)]"
            style={{ fontSize: '3.4cqw' }}
          >
            {citation}
          </p>
          {mark && (
            <p
              className="eyebrow text-[color:var(--night-muted)]"
              style={{ fontSize: '2.5cqw', marginTop: '1.6cqw' }}
            >
              {APP_NAME[language]}
            </p>
          )}
        </figcaption>
      </div>
    </figure>
  );
}
