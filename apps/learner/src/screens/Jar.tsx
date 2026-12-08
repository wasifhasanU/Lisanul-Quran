import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { FeelingCard } from '@lisanul/shared';
import { APP_NAME, copy } from '../copy.ts';
import { citeAyah } from '../domain/citation.ts';
import { cardFor, cardText, jar } from '../domain/library.ts';
import { litTokens } from '../domain/gifts.ts';
import { toLocalDate } from '../domain/streak.ts';
import { renderCard } from '../share/card.ts';
import { shareCard } from '../share/share.ts';
import { useApp } from '../store/app.tsx';
import { AyahLine, LitNote } from '../ui/AyahLine.tsx';
import { Screen } from '../ui/Screen.tsx';
import type { LearnerWord } from '../data/types.ts';

/**
 * The Feelings Jar (spec 3.5).
 *
 * Always open. Never behind a streak, a level or a payment, and never behind
 * sharing: a learner who is sad opens the jar, whatever else is true of their
 * week. It works with no network, because that is exactly when it is needed
 * (CLAUDE.md rule 5).
 *
 * What a card says — the ayah, its meaning, the short lesson, the kind line at
 * the end — is written by the experts in the portal and published there.
 * Nothing on this screen writes a word of it, and until cards are published a
 * feeling opens an honest "nothing here yet" (CLAUDE.md rule 1).
 *
 * For a heavy feeling the card adds one line pointing towards a parent or
 * someone trusted. Comfort, not therapy.
 */
export function Jar({ onBack }: { onBack: () => void }) {
  const { feelings, feelingCards, savedCards, settings } = useApp();
  const language = settings.language;
  const bn = language === 'bn';
  const [chosen, setChosen] = useState<string | null>(null);
  const [reopened, setReopened] = useState<string | null>(null);

  const words = useMemo(
    () => jar(feelings, feelingCards, language),
    [feelings, feelingCards, language],
  );
  const today = toLocalDate(new Date());

  const picked = chosen ? words.find((one) => one.feeling.key === chosen) : undefined;
  const card = reopened
    ? (feelingCards.find((one) => one.id === reopened) ?? null)
    : chosen
      ? cardFor(feelingCards, chosen, today)
      : null;
  const heavyNow = reopened
    ? (feelings.find((one) => one.key === card?.feeling)?.heavy ?? false)
    : (picked?.feeling.heavy ?? false);

  /** Only the kept cards that are still published, read live from the library. */
  const kept = savedCards
    .map((one) => feelingCards.find((published) => published.id === one.id))
    .filter((one): one is FeelingCard => Boolean(one));

  const choose = (key: string) => {
    setReopened(null);
    setChosen(chosen === key ? null : key);
  };

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl">{bn ? 'অনুভূতির কলস' : 'Feelings Jar'}</h1>
      <p className="mt-1 text-xs text-muted">
        {bn ? 'আজ কেমন লাগছে?' : 'How are you feeling today?'}
      </p>

      {words.length === 0 ? (
        <p className="mt-8 text-sm leading-relaxed text-muted" data-testid="jar-empty">
          {bn ? 'কলসটি এখনও তৈরি হচ্ছে।' : 'The jar is still being filled.'}
        </p>
      ) : (
        <ul className="mt-6 flex flex-wrap gap-2.5" data-testid="jar">
          {words.map(({ feeling, label }) => {
            const active = !reopened && chosen === feeling.key;
            return (
              <li key={feeling.key}>
                <button
                  type="button"
                  onClick={() => choose(feeling.key)}
                  aria-pressed={active}
                  data-testid={`feeling-${feeling.key}`}
                  className={`min-h-11 rounded-full border px-4 py-2 text-sm ${
                    active ? 'border-gold bg-gold-soft/60' : 'border-line'
                  }`}
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {card ? (
        <Unfolded key={card.id} card={card} heavy={heavyNow} language={language} />
      ) : (
        (chosen ?? null) !== null && (
          <p className="mt-8 text-sm leading-relaxed text-muted" data-testid="feeling-empty">
            {bn
              ? `“${picked?.label ?? ''}”-এর জন্য এখনও কোনো কার্ড প্রকাশিত হয়নি।`
              : `No card published for “${picked?.label ?? ''}” yet.`}
          </p>
        )
      )}

      {kept.length > 0 && !chosen && !reopened && (
        <section className="mt-10" data-testid="kept-cards">
          <h2 className="font-display text-base">{bn ? 'রাখা কার্ড' : 'Cards you kept'}</h2>
          <ul className="mt-3 space-y-2">
            {kept.map((one) => (
              <Kept
                key={one.id}
                card={one}
                language={language}
                onOpen={() => setReopened(one.id)}
              />
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}

/** One kept card on the shelf, named by its ayah rather than by a title. */
function Kept({
  card,
  language,
  onOpen,
}: {
  card: FeelingCard;
  language: 'bn' | 'en';
  onOpen: () => void;
}) {
  const { surahs } = useApp();
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        data-testid={`kept-${card.id}`}
        className="card flex w-full items-center gap-3 px-4 py-3 text-start text-sm"
      >
        <span className="flex-1">
          {citeAyah(surahs.get(card.surah), card.surah, card.ayah, language)}
        </span>
        <span aria-hidden="true" className="text-muted">
          →
        </span>
      </button>
    </li>
  );
}

/** The card, unfolding. */
function Unfolded({
  card,
  heavy,
  language,
}: {
  card: FeelingCard;
  heavy: boolean;
  language: 'bn' | 'en';
}) {
  const { words, progress, savedCards, keepCard, letCardGo } = useApp();
  const still = useReducedMotion();
  const bn = language === 'bn';
  const learned = useMemo(() => words.filter((word) => progress.has(word.id)), [words, progress]);

  const text = cardText(card, language);
  const kept = savedCards.some((one) => one.id === card.id);

  return (
    <motion.section
      className="mt-7"
      data-testid="feeling-card"
      initial={still ? { opacity: 0 } : { opacity: 0, y: 10, scaleY: 0.96 }}
      animate={{ opacity: 1, y: 0, scaleY: 1 }}
      transition={{ duration: still ? 0.15 : 0.32, ease: [0.22, 0.9, 0.3, 1] }}
      style={{ transformOrigin: 'top' }}
    >
      <AyahLine
        ayah={{ surah: card.surah, ayah: card.ayah, text: card.arabic_text }}
        words={learned}
        language={language}
        translation={text.translation}
      />
      <div className="mt-2">
        <LitNote language={language} />
      </div>

      {text.lesson && <p className="mt-6 text-[0.95rem] leading-[1.9]">{text.lesson}</p>}
      {text.comfort && (
        <p className="mt-4 text-[0.95rem] leading-[1.9] text-gold">{text.comfort}</p>
      )}

      {heavy && (
        <p
          className="mt-6 rounded-2xl bg-line/40 px-4 py-3 text-xs leading-relaxed text-muted"
          data-testid="heavy-note"
        >
          {bn
            ? 'এমন লাগলে কথা বলা ভালো — বাবা-মা, বড় কেউ, বা আপনি যাকে বিশ্বাস করেন তাকে বলুন।'
            : 'When it feels like this, telling someone helps — a parent, or anyone you trust.'}
        </p>
      )}

      <div className="mt-7 flex items-start justify-center gap-3">
        <button
          type="button"
          onClick={() => void (kept ? letCardGo(card.id) : keepCard(card.id, card.feeling))}
          data-testid="keep-card"
          className={`min-h-11 rounded-full border px-5 py-2 text-sm ${
            kept ? 'border-gold bg-gold-soft/60' : 'border-line'
          }`}
        >
          {kept ? (bn ? 'রাখা হয়েছে' : 'Kept') : bn ? 'রেখে দিন' : 'Keep'}
        </button>
        <ShareCard card={card} words={learned} language={language} />
      </div>
    </motion.section>
  );
}

/**
 * Sharing a card: the same picture a gift is shared as, and the same rules —
 * nothing about the learner goes with it, and nothing is unlocked by it.
 */
function ShareCard({
  card,
  words,
  language,
}: {
  card: FeelingCard;
  words: readonly LearnerWord[];
  language: 'bn' | 'en';
}) {
  const { surahs } = useApp();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const bn = language === 'bn';

  const onShare = async () => {
    setBusy(true);
    setSaved(false);
    try {
      const ayah = { surah: card.surah, ayah: card.ayah, text: card.arabic_text };
      const citation = citeAyah(surahs.get(card.surah), card.surah, card.ayah, language);
      const image = await renderCard({
        shape: 'square',
        ayah: { ...litTokens(ayah, words), citation },
        mark: APP_NAME[language],
      });
      const outcome = await shareCard(
        image,
        [card.arabic_text, citation, APP_NAME[language]].join('\n'),
        `card-${card.id}.png`,
      );
      if (outcome === 'saved') setSaved(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="text-center">
      <button
        type="button"
        onClick={() => void onShare()}
        disabled={busy}
        data-testid={`share-card-${card.id}`}
        className="min-h-11 rounded-full border border-line px-5 py-2 text-sm disabled:opacity-60"
      >
        {bn ? 'শেয়ার' : 'Share'}
      </button>
      {saved && (
        <span className="mt-2 block text-xs text-muted">
          {bn ? 'ডিভাইসে সংরক্ষিত।' : 'Saved to your device.'}
        </span>
      )}
    </span>
  );
}
