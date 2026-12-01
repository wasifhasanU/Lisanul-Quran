import { AnimatePresence, motion } from 'motion/react';

interface Props {
  state: 'idle' | 'right' | 'wrong';
  /** Shown under the pulse when the answer was wrong. Kind, never scolding. */
  correction?: string;
  language: 'bn' | 'en';
}

/**
 * Instant feedback: a green pulse for right, a gentle shake for wrong.
 *
 * The wrong state never says "wrong" — it shows the right answer and moves on.
 * The word comes back later in the lesson, which is the actual correction.
 */
export function Feedback({ state, correction, language }: Props) {
  return (
    <AnimatePresence>
      {state !== 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-6 ${
            state === 'right' ? 'text-right-' : ''
          }`}
        >
          <div
            className={`rounded-2xl px-5 py-4 text-center text-sm font-semibold ${
              state === 'right' ? 'bg-green text-white' : 'bg-gold-soft text-ink'
            }`}
          >
            {state === 'right'
              ? language === 'bn'
                ? 'ঠিক আছে'
                : 'That’s right'
              : correction
                ? `${language === 'bn' ? 'উত্তর' : 'Answer'}: ${correction}`
                : language === 'bn'
                  ? 'আবার দেখা হবে'
                  : 'We’ll come back to this'}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Wraps a question so it can pulse green or shake gently. */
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
