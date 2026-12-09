import { motion } from 'motion/react';
import type { Language } from '../../data/types.ts';
import { Khatam, Tick } from '../../ui/Khatam.tsx';
import { borderFor, type OptionState } from './states.ts';

/**
 * The pieces every exercise is built from.
 *
 * One vocabulary, so a lesson reads as one thing rather than four screens
 * that happen to follow each other. It was written for the choosing exercises
 * first and is shared from here so that matching, spotting and the flashcard
 * speak it too.
 *
 * The grammar of it, in four words:
 *
 * - **Prompt** — what to do, in spaced gold capitals. Never shouted.
 * - **Medallion** — the word under study on a paper khatam, the same star
 *   that marks a lesson on the path.
 * - **Right** — an emerald edge, a wash of mint, a gold star. Approval.
 *
 * What right, wrong and waiting look like is in `states.ts`, next door.
 */

/** The label above a question: spaced gold capitals, nothing shouted. */
export function Prompt({
  children,
  spaced = true,
}: {
  children: React.ReactNode;
  spaced?: boolean;
}) {
  return (
    <p className={`eyebrow text-center text-[color:var(--gold)] ${spaced ? 'mb-6' : ''}`}>
      {children}
    </p>
  );
}

/** The word on its medallion, with how it sounds underneath. */
export function Medallion({
  arabic,
  translit,
  size = 192,
  arabicClass = 'text-[2.75rem]',
  children,
}: {
  arabic: string;
  translit?: string | null;
  size?: number;
  /** The Arabic's size, for a word that needs more or less room. */
  arabicClass?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center">
      <span className="relative grid place-items-center">
        <Khatam
          size={size}
          fill="var(--paper-raised)"
          stroke="var(--gold)"
          strokeWidth={1.6}
          inner="rgba(217,184,102,0.45)"
        />
        <span
          lang="ar"
          dir="rtl"
          className={`absolute font-quran leading-none text-[color:var(--night-deep)] ${arabicClass}`}
        >
          {arabic}
        </span>
      </span>
      {translit && (
        <p
          className="mt-3 text-[0.8125rem] uppercase tracking-[0.22em] text-muted"
          data-testid="transliteration"
        >
          {translit}
        </p>
      )}
      {children}
    </div>
  );
}

/** The gold star that marks the right answer. */
export function CornerStar() {
  return (
    <span className="absolute end-2 top-2">
      <Khatam size={20} fill="foil">
        <Tick size={10} color="#0B241B" />
      </Khatam>
    </span>
  );
}

export function OptionButton({
  label,
  number,
  lang,
  state,
  onClick,
  disabled,
}: {
  label: string;
  number: string;
  lang: Language;
  state: OptionState;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.99 }}
      disabled={disabled}
      onClick={onClick}
      lang={lang}
      className={`flex w-full items-center gap-3 rounded-2xl border bg-raised px-4 py-4 text-start ${borderFor(state)}`}
    >
      <span className="w-5 shrink-0 text-xs text-muted">{number}</span>
      <span className="flex-1 font-display text-base leading-snug">{label}</span>
      {(state === 'chosen-right' || state === 'reveal') && (
        <Khatam size={20} fill="foil">
          <Tick size={10} color="#0B241B" />
        </Khatam>
      )}
    </motion.button>
  );
}
