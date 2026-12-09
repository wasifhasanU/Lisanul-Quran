import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Khatam, Tick } from './Khatam.tsx';
import { Mascot } from './Mascot.tsx';

interface Props {
  state: 'idle' | 'right' | 'wrong';
  /** Shown when the answer was wrong. Kind, never scolding. */
  correction?: string;
  language: 'bn' | 'en';
  /** The XP this answer earned, shown on the way past. */
  xp?: number;
  /** How many in a row, so a run can be celebrated at 3, 5 and 10. */
  streak?: number;
}

/**
 * What the app says the moment an answer lands.
 *
 * Right is a night-green sheet with a gold star and Hudhud appearing over the
 * top of it. Wrong is ivory and quiet: it shows the answer, says we will look
 * again, and never uses the word wrong. Nothing is lost, nothing is taken
 * away — the word simply comes round again later in the lesson, which is the
 * real correction.
 */
export function Feedback({ state, correction, language, xp, streak }: Props) {
  const bn = language === 'bn';
  const stillness = useReducedMotion();
  const milestone = streak && [3, 5, 10].includes(streak) ? streak : null;

  return (
    <AnimatePresence>
      {state !== 'idle' && (
        <motion.div
          initial={stillness ? { opacity: 0 } : { opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          exit={stillness ? { opacity: 0 } : { opacity: 0, y: 40 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-4"
          data-testid={`feedback-${state}`}
        >
          {milestone && state === 'right' && (
            <motion.p
              initial={stillness ? false : { x: -24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              className="mx-auto mb-2 w-fit rounded-full border border-[color:var(--gold)] px-3 py-1 text-[11px] tracking-widest text-[color:var(--gold)]"
            >
              {bn ? `টানা ${toBangla(milestone)}!` : `${milestone} in a row!`}
            </motion.p>
          )}

          {/* Hudhud leans in over the top edge of the sheet, which is why he
              is outside it: the sheet clips what crosses its own corners, and
              it would take his crest off. */}
          <div className="relative">
            <div className="pointer-events-none absolute -top-9 right-3 z-10">
              <Mascot
                pose={state === 'right' ? 'celebrate' : 'encourage'}
                size={64}
                hop={state === 'right'}
              />
            </div>

            <div
              className={`relative overflow-hidden rounded-3xl px-5 pb-5 pt-6 text-center ${
                state === 'right'
                  ? 'tone-dark khatam-dark border border-[color:var(--gold)]/40'
                  : 'tone-paper border border-line'
              }`}
            >
              {state === 'right' ? (
                <>
                  <Burst stillness={Boolean(stillness)} />
                  <p className="font-display text-lg text-[color:var(--gold)]">
                    {bn ? 'মাশাআল্লাহ, সঠিক!' : 'Mashallah, that’s right!'}
                  </p>
                  {xp !== undefined && (
                    <p className="mt-1 text-xs text-muted">
                      {bn ? `+${toBangla(xp)} এক্সপি` : `+${xp} XP`}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="font-display text-base">{bn ? 'আবার দেখি' : 'Let’s look again'}</p>
                  {correction && (
                    <p className="mt-2 text-sm text-ink/80">
                      <span className="text-muted">{bn ? 'উত্তর' : 'Answer'}: </span>
                      {correction}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A handful of small gold stars thrown out from the tick. */
function Burst({ stillness }: { stillness: boolean }) {
  const points = [
    { x: -62, y: -18 },
    { x: -34, y: -40 },
    { x: 0, y: -48 },
    { x: 34, y: -40 },
    { x: 62, y: -18 },
  ];

  return (
    <div className="relative mx-auto mb-2 grid h-12 w-12 place-items-center">
      <Khatam size={44} fill="foil">
        <Tick size={18} color="#0B241B" />
      </Khatam>
      {!stillness &&
        points.map((point, index) => (
          <motion.span
            key={index}
            className="absolute"
            initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }}
            animate={{ opacity: [0, 1, 0], scale: [0.4, 1, 0.8], x: point.x, y: point.y }}
            transition={{ duration: 0.75, delay: 0.05 * index, ease: 'easeOut' }}
          >
            <Khatam size={12} fill="var(--gold)" />
          </motion.span>
        ))}
    </div>
  );
}

const BANGLA = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;
const toBangla = (value: number) =>
  String(value).replace(/[0-9]/g, (digit) => BANGLA[Number(digit)]!);

/** Wraps a question so it can breathe on a right answer, or sway on a wrong one. */
export function FeedbackShell({
  state,
  children,
}: {
  state: 'idle' | 'right' | 'wrong';
  children: React.ReactNode;
}) {
  return (
    <motion.div
      animate={
        state === 'right'
          ? { scale: [1, 1.015, 1] }
          : state === 'wrong'
            ? { x: [0, -6, 6, -4, 4, 0] }
            : { scale: 1, x: 0 }
      }
      transition={{ duration: state === 'wrong' ? 0.4 : 0.35 }}
    >
      {children}
    </motion.div>
  );
}
