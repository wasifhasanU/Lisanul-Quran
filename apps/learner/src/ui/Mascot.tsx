import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

/**
 * Hudhud, the hoopoe.
 *
 * The one character in the app — the bird of Sulayman, who carried word
 * between him and the queen of Sheba, which is as good a job description as a
 * vocabulary companion could want. There are no others, and no faces.
 *
 * The drawings are not in the repository yet. Until a file is there, this
 * renders nothing at all: no box, no spinner, no apologetic placeholder, so
 * every screen keeps its layout and nobody sees a broken image. Drop the
 * files in and they appear.
 */

export type MascotPose = 'wave' | 'cheer' | 'think' | 'encourage' | 'celebrate' | 'sleep' | 'read';

export interface MascotProps {
  pose: MascotPose;
  /** Rendered width in pixels; the drawing keeps its own proportions. */
  size?: number;
  /** A gentle bob, as if breathing. Off where motion is unwelcome. */
  idle?: boolean;
  /** A small hop, for the moment an answer is right. */
  hop?: boolean;
  className?: string;
  /**
   * What the bird is doing, for a screen reader. Hudhud is decoration: the
   * default is silence, and a caller that means something by a pose says so.
   */
  label?: string;
}

/** Where the drawings live, in the order they are tried. */
export function mascotSources(pose: MascotPose): string[] {
  return [`/mascot/hudhud-${pose}.webp`, `/mascot/hudhud-${pose}.png`];
}

export function Mascot({
  pose,
  size = 96,
  idle = true,
  hop = false,
  className = '',
  label,
}: MascotProps) {
  const sources = mascotSources(pose);
  const stillness = useReducedMotion();

  // Which file is being tried, and for which pose. Keeping the pose in the
  // state means a new pose starts again from the first file without an
  // effect to reset it.
  const [attempt, setAttempt] = useState({ pose, index: 0, missing: false });
  const current = attempt.pose === pose ? attempt : { pose, index: 0, missing: false };

  if (current.missing) return null;
  const index = current.index;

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
      src={sources[index]}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={size}
      height={size}
      draggable={false}
      initial={stillness ? false : { scale: 0.7, opacity: 0 }}
      animate={animate}
      transition={transition}
      onError={() => {
        // Try the next format; when they are all gone, say nothing at all.
        setAttempt(
          index + 1 < sources.length
            ? { pose, index: index + 1, missing: false }
            : { pose, index, missing: true },
        );
      }}
      className={`pointer-events-none select-none ${className}`}
      style={{ width: size, height: 'auto' }}
      data-testid={`mascot-${pose}`}
    />
  );
}
