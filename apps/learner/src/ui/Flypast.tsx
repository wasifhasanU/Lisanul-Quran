import { motion, useReducedMotion } from 'motion/react';
import { Hudhud } from './hudhud/Hudhud.tsx';

/**
 * Hudhud flying across the screen, once.
 *
 * The only thing left of the flying he used to do between places: a fly-past
 * for a lesson with nothing missed. It is over in three seconds and nothing
 * waits on it, so a learner who looks away misses nothing of consequence.
 *
 * Stillness turns it off entirely rather than slowing it down — a bird
 * crossing the screen is motion however gently it is done.
 */
export function Flypast() {
  const stillness = useReducedMotion();
  if (stillness) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-10 z-10"
      initial={{ x: '-20vw', y: 0, opacity: 0 }}
      animate={{ x: '110vw', y: [0, -26, 6, -14, 0], opacity: [0, 1, 1, 1, 0.9] }}
      transition={{ duration: 3.4, ease: 'easeInOut', delay: 0.5 }}
      data-testid="flypast"
    >
      <motion.div
        animate={{ y: [0, -7, 0], rotate: [-3, 2, -3] }}
        transition={{ duration: 0.7, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Hudhud act="fly" size={72} />
      </motion.div>
    </motion.div>
  );
}
