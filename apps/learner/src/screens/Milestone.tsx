import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { motion, useReducedMotion } from 'motion/react';
import { digits } from '../copy.ts';
import type { Language } from '../data/types.ts';
import type { Gift } from '../domain/gifts.ts';
import { GiftFace } from '../ui/GiftView.tsx';
import { Khatam, Tick } from '../ui/Khatam.tsx';

/**
 * A milestone on the path.
 *
 * Every tenth lesson. Not the end of a lesson and not the end of the course —
 * a mark that a real stretch of path is behind the learner, and Hudhud is
 * there to meet it. One screen, one star, one line: what this is worth is
 * that it is rare, and the way to keep it rare is not to dress it up.
 *
 * Nothing is counted at anyone and nothing is withheld. The gift, where there
 * is one, is shown here rather than quietly filed in the vault, because a gift
 * nobody is handed is not a gift.
 */

interface Props {
  /** Which lesson of the path this is: 10, 20, 30… */
  lessonNumber: number;
  /** How many words are behind the learner now. */
  words: number;
  language: Language;
  /** What reaching it earned, if anything. Often nothing. */
  given: readonly Gift[];
  /** True when there is no more path after this one. */
  lastOfAll: boolean;
  onDone: () => void;
}

export function Milestone({
  lessonNumber,
  words,
  language,
  given,
  lastOfAll,
  onDone,
}: Props) {
  const bn = language === 'bn';
  const stillness = useReducedMotion();
  const lessons = digits(lessonNumber, language);

  return (
    <div className="tone-dark min-h-dvh" data-testid="milestone">
      <div className="night-glow">
        <div className="khatam-dark mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">
          {/* He flies up to meet it. */}
          <motion.div
            initial={stillness ? false : { y: 26, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          >
            <Hudhud act="celebrate" size={132} />
          </motion.div>

          <motion.div
            initial={stillness ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 170, damping: 14, delay: 0.15 }}
            className="mt-4"
          >
            <Khatam size={92} fill="foil" inner="rgba(11,36,27,0.3)">
              <Tick size={32} color="#0B241B" />
            </Khatam>
          </motion.div>

          <p className="eyebrow mt-7 text-[11px] text-gold/70" data-testid="milestone-at">
            {bn ? `${lessons}টি পাঠ` : `${lessons} lessons`}
          </p>
          <h1 className="mt-2 font-display text-[1.75rem] leading-tight text-gold">
            {lastOfAll
              ? bn
                ? 'পুরো পথ হাঁটা হয়েছে'
                : 'The whole path walked'
              : bn
                ? 'একটি মাইলফলক'
                : 'A milestone'}
          </h1>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted">
            {bn
              ? `${digits(words, language)}টি শব্দ এখন আপনার পিছনে। হুদহুদ এখানে অপেক্ষা করছিল।`
              : `${words} words behind you now. Hudhud was waiting here for you.`}
          </p>

          {given.length > 0 && (
            <div className="mt-8 w-full" data-testid="milestone-gifts">
              {given.map((gift) => (
                <GiftFace key={gift.id} gift={gift} words={[]} language={language} />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onDone}
            data-testid="milestone-done"
            className="foil mt-10 block w-full max-w-xs rounded-2xl px-5 py-3.5 font-display text-base text-[color:var(--night-bg)]"
          >
            {bn ? 'পথে ফিরে যান' : 'Back to the path'}
          </button>
        </div>
      </div>
    </div>
  );
}
