import { motion } from 'motion/react';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Centres a single focused thing — one job per screen. */
  center?: boolean;
}

export function Screen({ children, center = false }: Props) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.22, 0.9, 0.3, 1] }}
      className={`mx-auto w-full max-w-md px-4 ${center ? 'flex min-h-dvh flex-col justify-center' : 'pb-28 pt-4'}`}
    >
      {children}
    </motion.main>
  );
}
