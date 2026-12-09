import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { type MascotPose, mascotSource, screenDensity } from './mascot.ts';

/**
 * Hudhud on the screen.
 *
 * The drawing is a square with him standing at the bottom of it, so a pose
 * can be exchanged for another without his size or his footing changing. If a
 * file is ever missing this renders nothing at all — no box, no spinner, no
 * apologetic placeholder — and the screen keeps its layout.
 */

export interface MascotProps {
  pose: MascotPose;
  /** The side of his square, in pixels. */
  size?: number;
  /** A gentle bob, as if breathing. Off where motion is unwelcome. */
  idle?: boolean;
  /** A small hop, for the moment an answer is right. */
  hop?: boolean;
  /** Face the other way — for walking back along the path. */
  flip?: boolean;
  /**
   * Fetch him at once rather than when he scrolls into view. For the one
   * Hudhud a screen opens on; everything else waits its turn.
   */
  eager?: boolean;
  className?: string;
  /**
   * What he is doing, for a screen reader. Hudhud is decoration: the default
   * is silence, and a caller that means something by a pose says so.
   */
  label?: string;
}

export function Mascot({
  pose,
  size = 96,
  idle = true,
  hop = false,
  flip = false,
  eager = false,
  className = '',
  label,
}: MascotProps) {
  const stillness = useReducedMotion();
  const [missing, setMissing] = useState<MascotPose | null>(null);
  if (missing === pose) return null;

  // The entrance is a spring; the bob and the hop are tweens. A spring cannot
  // take three keyframes, so the two are kept apart rather than merged.
  const animate = stillness
    ? undefined
    : {
        opacity: 1,
        scale: hop ? [1, 1.06, 1] : 1,
        y: hop ? [0, -14, 0] : idle ? [0, -4, 0] : 0,
      };

  const transition = stillness
    ? undefined
    : {
        opacity: { duration: 0.2 },
        scale: hop
          ? { duration: 0.5, ease: 'easeOut' as const }
          : { type: 'spring' as const, stiffness: 260, damping: 18 },
        y: hop
          ? { duration: 0.5, ease: 'easeOut' as const }
          : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' as const },
      };

  return (
    <motion.img
      key={pose}
      src={mascotSource(pose, size, screenDensity())}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={size}
      height={size}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      initial={stillness ? false : { scale: 0.7, opacity: 0 }}
      animate={animate}
      transition={transition}
      onError={() => setMissing(pose)}
      className={`pointer-events-none select-none ${className}`}
      style={{ width: size, height: size, transform: flip ? 'scaleX(-1)' : undefined }}
      data-testid={`mascot-${pose}`}
    />
  );
}

export interface FlapProps extends Omit<MascotProps, 'pose' | 'idle' | 'hop'> {
  /** The two drawings to go between. */
  poses: readonly [MascotPose, MascotPose];
  /** Milliseconds a frame is held. */
  every?: number;
  /** How far he rises and falls with each frame, in pixels. */
  bounce?: number;
}

/**
 * Two drawings, one after the other: a walk, or a wingbeat.
 *
 * Where motion is unwelcome the first drawing simply stays, which is still a
 * bird on the path — only a still one.
 */
export function MascotFlap({ poses, every = 260, bounce = 0, ...rest }: FlapProps) {
  const stillness = useReducedMotion();
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (stillness) return;
    const timer = window.setInterval(() => setFrame((at) => (at + 1) % 2), every);
    return () => window.clearInterval(timer);
  }, [stillness, every]);

  // A fixed pair, so which of the two it is can be named outright.
  const step = stillness ? 0 : frame % 2;
  const pose = step === 0 ? poses[0] : poses[1];

  return (
    <motion.div
      className="inline-block"
      animate={stillness || !bounce ? undefined : { y: step === 0 ? 0 : -bounce }}
      transition={{ duration: every / 1000, ease: 'easeInOut' }}
      data-testid="mascot-flap"
    >
      <Mascot pose={pose} idle={false} {...rest} />
    </motion.div>
  );
}
