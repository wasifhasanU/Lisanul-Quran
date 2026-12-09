import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { RegionTheme } from '@lisanul/shared';
import { digits } from '../copy.ts';
import type { Language } from '../data/types.ts';
import { Khatam } from './Khatam.tsx';
import { Mascot, MascotFlap } from './Mascot.tsx';
import { preloadMascot } from './mascot.ts';

/**
 * Hudhud flies.
 *
 * On the path he walks, from lesson to lesson. Leaving a place behind is the
 * one moment he takes off: a short flight over the land, and he comes down in
 * the next place, which is where the next lesson is (spec 3.2).
 *
 * The land is drawn, not photographed, and it is only land: rolling ground,
 * water, a sky. There are no people in it and no faces anywhere (spec 5). It
 * is coloured from the place being flown to, so arriving looks like arriving
 * somewhere else.
 *
 * Nothing is lost by skipping it. The button is there from the first frame,
 * and where motion is unwelcome there is no flight at all — the place is
 * simply announced.
 */

interface FlightProps {
  /** The place being flown to. */
  to: { name: string; about: string; number: number; theme: RegionTheme };
  language: Language;
  onDone: () => void;
}

export function RegionFlight({ to, language, onDone }: FlightProps) {
  const bn = language === 'bn';
  const stillness = useReducedMotion();

  // Long enough to watch, short enough that nobody waits for it; and the
  // button below ends it sooner.
  useEffect(() => {
    if (stillness) return;
    const timer = setTimeout(onDone, 7_000);
    return () => clearTimeout(timer);
  }, [onDone, stillness]);

  // The wings stop a moment before the arc does, so he comes down on his feet
  // rather than beating them all the way into the ground.
  const [down, setDown] = useState(false);
  const landed = Boolean(stillness) || down;
  useEffect(() => {
    if (stillness) return;
    preloadMascot('land', 96);
    const timer = setTimeout(() => setDown(true), 4_300);
    return () => clearTimeout(timer);
  }, [stillness]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="tone-dark fixed inset-0 z-40 overflow-hidden"
      style={{ backgroundColor: to.theme.ground }}
      data-testid="region-flight"
    >
      <Land theme={to.theme} stillness={Boolean(stillness)} />

      {/* Across the sky, and down into the new place. */}
      <motion.div
        className="absolute"
        initial={stillness ? { left: '50%', top: '32%' } : { left: '-22%', top: '26%' }}
        animate={
          stillness ? undefined : { left: ['-22%', '38%', '50%'], top: ['26%', '16%', '34%'] }
        }
        transition={{ duration: 4.6, ease: 'easeInOut', times: [0, 0.6, 1] }}
        style={{ transform: 'translate(-50%, -50%)' }}
      >
        <Wingbeat stillness={landed}>
          {landed ? (
            <Mascot pose="land" size={96} idle={false} eager />
          ) : (
            <MascotFlap poses={['fly-up', 'fly-down']} every={200} size={96} eager />
          )}
        </Wingbeat>
      </motion.div>

      <div className="absolute inset-x-0 bottom-0 px-6 pb-10 text-center">
        <motion.div
          initial={stillness ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: stillness ? 0 : 3.4, duration: 0.6 }}
        >
          <p className="eyebrow text-muted">
            {bn ? 'হুদহুদ উড়ে চলল' : 'Hudhud flies on'} · {bn ? 'অঞ্চল' : 'Region'}{' '}
            {digits(to.number, language)}
          </p>
          <h2 className="mt-2 font-display text-[1.75rem] leading-tight text-gold">{to.name}</h2>
          {to.about && <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{to.about}</p>}
        </motion.div>

        <button
          type="button"
          onClick={onDone}
          data-testid="flight-done"
          className="foil mx-auto mt-8 block w-full max-w-xs rounded-2xl px-5 py-3.5 font-display text-base text-[color:var(--night-bg)]"
        >
          {bn ? 'এখানে নামুন' : 'Land here'}
        </button>
      </div>
    </motion.div>
  );
}

/**
 * The land below: ground, water and a sky, in the colours of the place being
 * arrived at. Shapes only — no people, no faces, nothing that could be taken
 * for a likeness of anyone (spec 5).
 */
function Land({ theme, stillness }: { theme: RegionTheme; stillness: boolean }) {
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <div
        className="absolute inset-x-0 top-0 h-2/3"
        style={{
          background: `radial-gradient(70% 60% at 50% 0%, ${theme.glow} 0%, transparent 75%)`,
        }}
      />

      {/* A few stars, still. */}
      {STARS.map((star, index) => (
        <span
          key={index}
          className="absolute"
          style={{ left: `${star.x}%`, top: `${star.y}%`, opacity: star.o }}
        >
          <Khatam size={star.s} fill={theme.accent} />
        </span>
      ))}

      {/* Three ridges, the nearest drifting past as he flies. */}
      {RIDGES.map((ridge, index) => (
        <motion.svg
          key={index}
          viewBox="0 0 400 120"
          preserveAspectRatio="none"
          className="absolute inset-x-0"
          style={{ bottom: ridge.bottom, height: ridge.height }}
          initial={stillness ? false : { x: ridge.from }}
          animate={stillness ? undefined : { x: ridge.to }}
          transition={{ duration: 6, ease: 'linear' }}
        >
          <path d={ridge.d} fill={ridge.fill(theme)} fillOpacity={ridge.opacity} />
        </motion.svg>
      ))}
    </div>
  );
}

/** A wing-beat: a small rise and fall, quicker than the bob on the path. */
function Wingbeat({ stillness, children }: { stillness: boolean; children: React.ReactNode }) {
  return (
    <motion.div
      animate={stillness ? undefined : { y: [0, -7, 0], rotate: [-3, 2, -3] }}
      transition={{ duration: 0.7, repeat: Infinity, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  );
}

const STARS = [
  { x: 12, y: 14, s: 7, o: 0.5 },
  { x: 28, y: 8, s: 5, o: 0.35 },
  { x: 68, y: 12, s: 6, o: 0.45 },
  { x: 84, y: 20, s: 9, o: 0.3 },
  { x: 46, y: 22, s: 5, o: 0.25 },
];

const RIDGES = [
  {
    // Far hills.
    d: 'M0 120 L0 70 Q 50 38 100 62 Q 150 86 200 52 Q 260 20 320 56 Q 360 78 400 64 L400 120 Z',
    fill: (theme: RegionTheme) => theme.glow,
    opacity: 0.55,
    bottom: '22%',
    height: '18%',
    from: 0,
    to: -14,
  },
  {
    // Water, or the floor of a valley.
    d: 'M0 120 L0 84 Q 80 70 160 82 Q 240 94 320 78 Q 360 70 400 80 L400 120 Z',
    fill: (theme: RegionTheme) => theme.accent,
    opacity: 0.18,
    bottom: '10%',
    height: '20%',
    from: 0,
    to: -30,
  },
  {
    // The near ground, moving fastest.
    d: 'M0 120 L0 58 Q 60 24 120 54 Q 180 84 240 46 Q 300 12 360 48 Q 382 62 400 56 L400 120 Z',
    fill: () => '#000000',
    opacity: 0.45,
    bottom: '-2%',
    height: '16%',
    from: 0,
    to: -60,
  },
];

/**
 * A celebration flight: Hudhud crosses the screen once, high up.
 *
 * For the big moments — a place finished, a lesson answered perfectly — where
 * there is nothing to go to afterwards, so nothing stops and nothing waits.
 */
export function CelebrationFlight() {
  const stillness = useReducedMotion();
  if (stillness) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-10 z-10"
      initial={{ x: '-20vw', y: 0, opacity: 0 }}
      animate={{ x: '110vw', y: [0, -26, 6, -14, 0], opacity: [0, 1, 1, 1, 0.9] }}
      transition={{ duration: 3.4, ease: 'easeInOut', delay: 0.5 }}
      data-testid="celebration-flight"
    >
      <Wingbeat stillness={false}>
        <MascotFlap poses={['fly-up', 'fly-down']} every={200} size={64} />
      </Wingbeat>
    </motion.div>
  );
}
