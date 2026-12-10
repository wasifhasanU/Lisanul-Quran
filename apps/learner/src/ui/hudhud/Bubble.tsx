import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

/**
 * What Hudhud is saying, in a bubble beside him.
 *
 * It is small, it goes away on its own, and it never has a button in it: he
 * is company on the walk, not another thing to dismiss. Nothing in here is
 * ever read aloud over what the learner is doing, so it is polite rather
 * than assertive to a screen reader.
 */
export function Bubble({
  say,
  side = 'right',
}: {
  say: string | null;
  /** Which side of him it sits on, so it never runs off the screen. */
  side?: 'left' | 'right';
}) {
  const stillness = useReducedMotion();

  return (
    <AnimatePresence>
      {say && (
        <motion.div
          key={say}
          role="status"
          aria-live="polite"
          initial={stillness ? false : { opacity: 0, y: 6, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={stillness ? undefined : { opacity: 0, y: -4, scale: 0.97 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className={`tone-paper pointer-events-none absolute bottom-full z-20 mb-1 w-max max-w-[11rem] rounded-2xl border border-[color:var(--paper-line)] px-3 py-1.5 text-xs leading-snug shadow-lg ${
            side === 'right' ? 'left-1/2 -translate-x-3' : 'right-1/2 translate-x-3'
          }`}
          data-testid="hudhud-says"
        >
          {say}
          {/* The tail of the bubble, pointing back down at him. */}
          <span
            className={`absolute top-full h-0 w-0 border-x-[6px] border-t-[7px] border-x-transparent ${
              side === 'right' ? 'left-4' : 'right-4'
            }`}
            style={{ borderTopColor: 'var(--paper-raised)' }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
