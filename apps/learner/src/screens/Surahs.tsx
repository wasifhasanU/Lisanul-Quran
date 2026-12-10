import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { copy, digits } from '../copy.ts';
import { surahName } from '../domain/citation.ts';
import {
  brightest,
  lightSurahs,
  loadSurahCounts,
  type SurahCounts,
  type SurahLight,
} from '../domain/surahs.ts';
import { useApp } from '../store/app.tsx';
import { Screen } from '../ui/Screen.tsx';
import type { Surah } from '@lisanul/shared';
import type { Language } from '../data/types.ts';

/**
 * The surahs, lighting up (spec 3.8).
 *
 * The whole-Quran meter on the profile answers the same question for the book
 * as a whole; this is that answer surah by surah, which is the one a learner
 * can act on — "Al-Ikhlas is 53% yours, go and read it."
 *
 * Every word counts everywhere it stands, so a surah lights up as much from
 * the commonest words as from the ones learned in its own place on the path.
 */
export function Surahs({ onBack }: { onBack: () => void }) {
  const { words, progress, surahs, settings } = useApp();
  const language = settings.language;
  const bn = language === 'bn';
  const [counts, setCounts] = useState<SurahCounts | null>(null);

  // A quarter of a megabyte of occurrence counts, fetched the first time this
  // screen is opened and not before. It is part of the build, so it is already
  // on the device when there is no network.
  useEffect(() => {
    let alive = true;
    void loadSurahCounts().then((loaded) => {
      if (alive) setCounts(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  const learned = useMemo(() => words.filter((word) => progress.has(word.id)), [words, progress]);

  const lights = useMemo(() => (counts ? lightSurahs(learned, counts) : null), [learned, counts]);
  const best = lights ? brightest(lights.surahs) : null;

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl">{bn ? 'সূরা ধরে ধরে' : 'Surah by surah'}</h1>
      <p className="mt-1 text-xs text-muted">
        {bn
          ? 'প্রতিটি শেখা শব্দ যেখানেই আছে, সেই সূরাটুকু আলোকিত করে।'
          : 'Every word you learn lights up each surah it stands in.'}
      </p>

      {best && (
        // The sentence the whole screen exists for (spec 2.1).
        <p className="mt-5 font-display text-base leading-relaxed" data-testid="brightest">
          {bn
            ? `${nameOf(best.number, surahs, language)}-এর ${digits(best.percent, language)}% শব্দ এখন আপনি বোঝেন।`
            : `You now understand ${digits(best.percent, language)}% of the words in ${nameOf(best.number, surahs, language)}.`}
        </p>
      )}

      {lights === null ? (
        <p className="mt-10 text-center text-sm text-muted">…</p>
      ) : learned.length === 0 ? (
        <div className="mt-10 text-center" data-testid="surahs-empty">
          <Hudhud act="idle" size={92} className="mx-auto" />
          <p className="mt-5 text-sm leading-relaxed text-muted">
            {bn
              ? 'এখনও কিছু শেখা হয়নি। প্রথম শব্দটিই অনেকগুলো সূরায় একসাথে আলো জ্বালাবে।'
              : 'Nothing learned yet. Your very first word lights up a corner of many surahs at once.'}
          </p>
        </div>
      ) : (
        <ul className="mt-6 space-y-3" data-testid="surah-list">
          {lights.surahs.map((surah) => (
            <li key={surah.number}>
              <div className="flex items-baseline gap-3">
                <span className="w-8 shrink-0 text-[11px] text-muted">
                  {digits(surah.number, language)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">
                  {nameOf(surah.number, surahs, language)}
                </span>
                <span className="shrink-0 text-xs font-semibold text-gold">
                  {percentLabel(surah, language)}
                </span>
              </div>
              <div className="mt-1.5 ms-11 h-1.5 overflow-hidden rounded-full bg-line">
                <motion.div
                  className="h-full rounded-full bg-gold"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.max(surah.fraction * 100, surah.covered > 0 ? 1.5 : 0)}%`,
                  }}
                  transition={{ type: 'spring', stiffness: 80, damping: 22 }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {lights !== null && lights.unknown > 0 && (
        <p className="mt-6 text-[11px] leading-relaxed text-muted" data-testid="surahs-unknown">
          {bn
            ? `${digits(lights.unknown, language)}টি শেখা শব্দ কোথায় কোথায় আছে তা এখনও গোনা হয়নি, তাই প্রকৃত হিসাব এর চেয়ে বেশি।`
            : `${digits(lights.unknown, language)} ${lights.unknown === 1 ? 'word you have met has' : 'words you have met have'} no occurrence counts yet, so the real figures are higher than these.`}
        </p>
      )}
    </Screen>
  );
}

/** The surah's name, or the word for "Surah" and its number where there is none. */
function nameOf(number: number, surahs: ReadonlyMap<number, Surah>, language: Language): string {
  return (
    surahName(surahs.get(number), language) ??
    `${language === 'bn' ? 'সূরা' : 'Surah'} ${digits(number, language)}`
  );
}

/**
 * A rounded percentage, except where rounding would say nothing at all: a
 * surah a learner has a foothold in says so rather than reading as 0%.
 */
function percentLabel(surah: SurahLight, language: Language): string {
  if (surah.covered > 0 && surah.percent === 0) return language === 'bn' ? '<১%' : '<1%';
  return `${digits(surah.percent, language)}%`;
}
