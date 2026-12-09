import { useEffect, useMemo, useState } from 'react';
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
 * Both drawings are on the screen the whole time, stacked exactly on top of
 * one another, and the animation only decides which of them is opaque. That
 * is the whole trick, and it is worth saying why, because the obvious way is
 * what was here before and it blinked.
 *
 * Swapping one <img> between two sources means the browser must find, decode
 * and paint the new one, and for a frame or two there is nothing there —
 * which at four frames a second reads as a flicker rather than a walk. Worse,
 * the old version gave the image a key that changed with the frame, so React
 * threw the element away and built a new one every time, and each new one ran
 * its entrance animation from scale 0.7 and opacity 0. He was fading in from
 * nothing, twice a second.
 *
 * So: two elements, never replaced, never re-keyed, and nothing animated but
 * opacity — which the compositor can do without touching layout or paint. The
 * switch is instant rather than a crossfade, because these are frames of one
 * movement and not two pictures dissolving; a fade would read as a ghost.
 *
 * Nothing moves until both drawings have decoded. A wingbeat that starts
 * while the second frame is still arriving is the same flicker by another
 * route, so the pair is loaded first and he simply stands there — the first
 * frame alone — until the other is ready.
 *
 * Where motion is unwelcome the first drawing stays and nothing beats, which
 * is still a bird on the path. Only a still one.
 */
export function MascotFlap({
  poses,
  every = 260,
  bounce = 0,
  size = 96,
  flip = false,
  eager = false,
  className = '',
  label,
}: FlapProps) {
  const stillness = useReducedMotion();
  const density = screenDensity();
  const [frame, setFrame] = useState(0);

  // Named by what they are for, not merely whether they happened. A caller
  // writes `poses={['walk-1', 'walk-2']}`, which is a new array on every
  // render, so anything that keyed off the array itself would start again
  // forever. These key off the two file names, which do not change.
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const [missingFor, setMissingFor] = useState<string | null>(null);

  const first = poses[0];
  const second = poses[1];
  const sources = useMemo(
    () =>
      [mascotSource(first, size, density), mascotSource(second, size, density)] as [string, string],
    [first, second, size, density],
  );
  const pair = sources.join('|');

  // Readiness belongs to a particular pair of drawings. Derived rather than
  // reset, so changing size or pose starts the wait again on its own and no
  // effect has to undo the last one's answer.
  const ready = readyFor === pair;
  const missing = missingFor === pair;

  // Both drawings, decoded, before either is shown moving. decode() is what
  // puts a drawing in the browser's decoded cache; without it the first
  // switch still pays for a decode, which is exactly the frame that blinks.
  useEffect(() => {
    let alive = true;

    const fetchOne = (src: string) =>
      new Promise<boolean>((resolve) => {
        const image = new Image();
        image.onload = () => {
          // A decode that refuses is not a failure to load: some browsers
          // refuse on a detached image. It loaded, so it can be drawn.
          void image
            .decode()
            .catch(() => undefined)
            .then(() => resolve(true));
        };
        image.onerror = () => resolve(false);
        image.src = src;
      });

    void Promise.all(sources.map(fetchOne)).then((found) => {
      if (!alive) return;
      if (found.every(Boolean)) setReadyFor(pair);
      else setMissingFor(pair);
    });

    return () => {
      alive = false;
    };
  }, [sources, pair]);

  // The beat starts only once both are in hand, so the first switch is as
  // cheap as every one after it.
  useEffect(() => {
    if (stillness || !ready) return;
    const timer = window.setInterval(() => setFrame((at) => (at + 1) % 2), every);
    return () => window.clearInterval(timer);
  }, [stillness, ready, every]);

  if (missing) return null;

  const step = stillness || !ready ? 0 : frame;

  return (
    <motion.div
      className={`relative inline-block ${className}`}
      style={{ width: size, height: size, transform: flip ? 'scaleX(-1)' : undefined }}
      initial={stillness ? false : { scale: 0.7, opacity: 0 }}
      animate={
        stillness ? undefined : { scale: 1, opacity: 1, y: bounce && step === 1 ? -bounce : 0 }
      }
      transition={{
        opacity: { duration: 0.2 },
        scale: { type: 'spring', stiffness: 260, damping: 18 },
        y: { duration: every / 1000, ease: 'easeInOut' },
      }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-testid="mascot-flap"
      data-frame={step}
    >
      {poses.map((pose, at) => (
        <img
          // Keyed by the pose, which never changes for a given flap: these two
          // elements are built once and kept.
          key={pose}
          src={sources[at]}
          alt=""
          aria-hidden="true"
          width={size}
          height={size}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          className="pointer-events-none absolute inset-0 select-none"
          style={{ width: size, height: size, opacity: step === at ? 1 : 0 }}
          data-testid={`mascot-${pose}`}
        />
      ))}
    </motion.div>
  );
}
