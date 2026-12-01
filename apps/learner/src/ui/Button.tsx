import { motion, type HTMLMotionProps } from 'motion/react';
import type { ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';

interface Props extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  full?: boolean;
  children: ReactNode;
}

const STYLES: Record<Variant, string> = {
  primary: 'bg-green text-white shadow-sm',
  secondary: 'bg-raised text-ink border border-line',
  ghost: 'text-muted',
};

/** Touch target is never below 48px — thumbs, not cursors. */
export function Button({ variant = 'primary', full = false, className = '', ...props }: Props) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 520, damping: 30 }}
      className={`min-h-[3rem] rounded-2xl px-5 text-base font-semibold transition-colors disabled:opacity-40 ${
        STYLES[variant]
      } ${full ? 'w-full' : ''} ${className}`}
      {...props}
    />
  );
}
