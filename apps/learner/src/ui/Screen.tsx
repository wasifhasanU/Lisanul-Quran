import { motion } from 'motion/react';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Centres a single focused thing — one job per screen. */
  center?: boolean;
  /**
   * Which side of the design a screen is on. Reading happens on paper, so
   * that is the default; the path and the end of a lesson set their own.
   */
  tone?: 'paper' | 'inherit';
}

export function Screen({ children, center = false, tone = 'paper' }: Props) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.22, 0.9, 0.3, 1] }}
      className={`${tone === 'paper' ? 'tone-paper' : ''} mx-auto w-full max-w-md px-4 ${
        center ? 'flex min-h-dvh flex-col justify-center' : 'min-h-dvh pb-28 pt-4'
      }`}
    >
      {children}
    </motion.main>
  );
}
