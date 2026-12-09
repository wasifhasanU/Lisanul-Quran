import { useState } from 'react';
import type { RegionPlan } from '../domain/journey.ts';

/**
 * A way to watch the flight, and the end of a journey, without earning them.
 * Development only.
 *
 * Leaving a place is the one moment Hudhud takes off, and it arrives after
 * the last lesson of a region — which is a long way to walk every time the
 * wingbeat or the landing needs looking at. This jumps straight to it, and to
 * the arrival at the end of a whole journey, which is further still.
 *
 * It changes nothing: no progress is written, no lesson is marked done, no
 * streak moves. It only shows the scene, which is the only thing there is to
 * check here.
 *
 * This never reaches a learner. The caller renders it behind
 * `import.meta.env.DEV`, so in a production build the whole branch is a
 * constant `false` and the module goes with it. `pnpm build` is checked for
 * the string that labels it.
 */

interface Props {
  journey: RegionPlan[];
  onFly: (to: RegionPlan) => void;
  onArrive: (journey: number) => void;
}

export function DevFlight({ journey, onFly, onArrive }: Props) {
  const [at, setAt] = useState(0);
  if (journey.length === 0) return null;

  const to = journey[at % journey.length]!;

  return (
    <div className="pointer-events-auto fixed bottom-24 left-3 z-30 flex items-center gap-1.5">
      <button
        type="button"
        data-testid="dev-fly"
        onClick={() => onFly(to)}
        className="rounded-full border border-dashed border-[color:var(--gold)]/60 bg-black/40 px-3 py-1.5 text-[11px] text-[color:var(--gold)] backdrop-blur"
      >
        dev · fly to {to.name}
      </button>
      <button
        type="button"
        aria-label="next place"
        data-testid="dev-fly-next"
        onClick={() => setAt((current) => (current + 1) % journey.length)}
        className="rounded-full border border-dashed border-[color:var(--gold)]/60 bg-black/40 px-2.5 py-1.5 text-[11px] text-[color:var(--gold)] backdrop-blur"
      >
        ›
      </button>
      <button
        type="button"
        data-testid="dev-journey-end"
        onClick={() => onArrive(to.journey)}
        className="rounded-full border border-dashed border-[color:var(--gold)]/60 bg-black/40 px-3 py-1.5 text-[11px] text-[color:var(--gold)] backdrop-blur"
      >
        end of J{to.journey}
      </button>
    </div>
  );
}
