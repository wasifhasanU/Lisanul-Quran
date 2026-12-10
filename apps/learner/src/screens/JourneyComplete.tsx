import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { motion, useReducedMotion } from 'motion/react';
import { journeyByNumber, journeyName } from '@lisanul/shared/regions';
import { digits } from '../copy.ts';
import type { Language } from '../data/types.ts';
import type { RegionPlan } from '../domain/journey.ts';
import { Khatam, Tick } from '../ui/Khatam.tsx';

/**
 * The end of a journey.
 *
 * Not the end of a lesson and not the end of a place — the end of a whole arc
 * of the path. Journey 1 opens in the cave where the first word was read and
 * closes in the valley of Sheba, which is the one place on this path Hudhud
 * himself went: he flew home from there with news of a throne and a sun, and
 * that is what this moment is. He has come back, and so has the learner.
 *
 * One thing on the screen (CLAUDE.md rule 4): the arrival. The path walked is
 * drawn under it as the places themselves, in their own colours, from the
 * first to the last — not a ledger of fourteen rows, which would push the
 * arrival off the top of the screen and turn an ending into a receipt.
 * Nothing is counted at anyone, and nothing is withheld.
 */

interface Props {
  journey: number;
  /** The places of this journey, in the order they were walked. */
  places: readonly RegionPlan[];
  language: Language;
  onDone: () => void;
}

export function JourneyComplete({ journey, places, language, onDone }: Props) {
  const bn = language === 'bn';
  const stillness = useReducedMotion();
  const named = journeyByNumber(journey);
  const words = places.reduce((total, place) => total + place.words, 0);
  const opened = places[0];
  const closed = places.at(-1);

  return (
    <div className="tone-dark min-h-dvh" data-testid="journey-complete">
      <div className="night-glow">
        <div className="khatam-dark mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">
          {/* He flew home with the news. */}
          <Hudhud act="celebrate" size={132} />

          <motion.div
            initial={stillness ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 170, damping: 14 }}
            className="mt-4"
          >
            <Khatam size={92} fill="foil" inner="rgba(11,36,27,0.3)">
              <Tick size={32} color="#0B241B" />
            </Khatam>
          </motion.div>

          <p className="eyebrow mt-7 text-[11px] text-gold/70">
            {named ? journeyName(named, language) : `${bn ? 'যাত্রা' : 'Journey'} ${journey}`}
          </p>
          <h1 className="mt-2 font-display text-[1.75rem] leading-tight text-gold">
            {bn ? 'যাত্রা সম্পূর্ণ' : 'Journey complete'}
          </h1>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted">
            {bn
              ? `হুদহুদ খবর নিয়ে ঘরে ফিরেছে। ${digits(places.length, language)}টি জায়গা, ${digits(words, language)}টি শব্দ — পুরো পথটি হাঁটা হয়েছে।`
              : `Hudhud has flown home with the news. ${places.length} places, ${words} words — the whole path walked.`}
          </p>

          {/* The path itself: every place walked, in its own colour, from the
              cave to the valley. */}
          <ol
            className="mt-8 flex w-full flex-wrap items-center justify-center gap-2"
            data-testid="journey-places"
          >
            {places.map((place) => (
              <li key={place.key} title={place.name}>
                <span className="sr-only">{place.name}</span>
                <span
                  aria-hidden="true"
                  className="block h-2.5 w-2.5 rounded-full ring-1 ring-line/60"
                  style={{ backgroundColor: place.theme.accent }}
                />
              </li>
            ))}
          </ol>

          {opened && closed && (
            <p className="mt-4 text-xs text-muted">
              {opened.name}
              <span aria-hidden="true" className="mx-2 text-gold/50">
                →
              </span>
              {closed.name}
            </p>
          )}

          <button
            type="button"
            onClick={onDone}
            data-testid="journey-done"
            className="foil mt-10 block w-full max-w-xs rounded-2xl px-5 py-3.5 font-display text-base text-[color:var(--night-bg)]"
          >
            {bn ? 'পথে ফিরে যান' : 'Back to the path'}
          </button>
        </div>
      </div>
    </div>
  );
}
