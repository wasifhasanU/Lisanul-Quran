import { useState } from 'react';
import { ACTS, Hudhud, type Act } from '../ui/hudhud/Hudhud.tsx';
import { PROPS, type PropName } from '../ui/hudhud/props.tsx';
import { CANVAS } from '../ui/hudhud/rig.ts';

/**
 * Every act Hudhud has, playing at once.
 *
 * Development only — it is never reachable from the app and never built
 * into what a learner is sent. It exists because animation cannot be read
 * from a diff: the only way to know whether a walk looks like walking is to
 * watch it next to the others and see which one is wrong.
 *
 * The one-shot acts (hop, land, celebrate) are replayed on a timer here so
 * they can be watched without clicking; in the app each plays once when the
 * thing it belongs to happens.
 */

const ONE_SHOT = new Set<Act>(['hop', 'land', 'celebrate']);

function Card({ act, facing, size }: { act: Act; facing: 'right' | 'left'; size: number }) {
  const [run, setRun] = useState(0);

  return (
    <figure className="m-0 flex flex-col items-center gap-2 rounded-2xl bg-raised p-3">
      <div
        className="grid place-items-center"
        style={{ width: size * (CANVAS.w / CANVAS.h) + 24, height: size + 12 }}
      >
        <Hudhud key={`${act}-${run}`} act={act} size={size} facing={facing} label={act} />
      </div>
      <figcaption className="text-xs text-muted">{act}</figcaption>
      {ONE_SHOT.has(act) && (
        <button
          type="button"
          onClick={() => setRun((at) => at + 1)}
          className="min-h-9 rounded-lg border border-line px-3 text-xs"
        >
          play again
        </button>
      )}
    </figure>
  );
}

export function HudhudReview({ onBack }: { onBack: () => void }) {
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [size, setSize] = useState(140);
  const [held, setHeld] = useState<PropName | 'none'>('none');
  // Off by default, and it ships nothing: the overlay looks for a crop of
  // the character sheet dropped at public/_review/three-quarter.png, which
  // is how the rig was lined up against the sheet in the first place. With
  // no file there it hides itself rather than showing a broken picture.
  const [sheet, setSheet] = useState(false);
  const [noSheet, setNoSheet] = useState(false);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-11 rounded-xl border border-line px-4 text-sm"
        >
          Back
        </button>
        <h1 className="font-display text-xl">Hudhud</h1>
        <button
          type="button"
          onClick={() => setFacing((way) => (way === 'right' ? 'left' : 'right'))}
          className="min-h-11 rounded-xl border border-line px-4 text-sm"
        >
          facing {facing}
        </button>
        <label className="flex items-center gap-2 text-sm text-muted">
          size
          <input
            type="range"
            min={48}
            max={260}
            value={size}
            onChange={(event) => setSize(Number(event.target.value))}
          />
          {size}
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          prop
          <select
            value={held}
            onChange={(event) => setHeld(event.target.value as PropName | 'none')}
            className="rounded-lg border border-line bg-transparent px-2 py-1"
          >
            <option value="none">none</option>
            {Object.keys(PROPS).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={sheet}
            onChange={(event) => setSheet(event.target.checked)}
          />
          against the sheet
        </label>
      </div>

      {sheet && !noSheet && (
        // The character sheet's own three-quarter view, behind the rig, so
        // the two can be lined up. The image is not part of the app; if it
        // is not there this simply shows the rig on its own.
        <div className="relative mb-6 inline-block rounded-2xl bg-raised p-3">
          <div className="relative" style={{ width: 300, height: 450 }}>
            <img
              src="/_review/three-quarter.png"
              alt=""
              onError={() => setNoSheet(true)}
              className="absolute inset-0 h-full w-full object-contain opacity-45"
            />
            <div className="absolute inset-0 grid place-items-center">
              <Hudhud act="idle" size={450} label="rig over the sheet" />
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted">rig over the character sheet</p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {ACTS.map((act) => (
          <Card key={act} act={act} facing={facing} size={size} />
        ))}
      </div>

      {held !== 'none' && (
        <div className="mt-6 flex flex-wrap gap-3">
          {(['idle', 'wave', 'encourage'] as const).map((act) => (
            <figure
              key={act}
              className="m-0 flex flex-col items-center gap-2 rounded-2xl bg-raised p-3"
            >
              <Hudhud act={act} size={size} facing={facing} prop={PROPS[held]} label={act} />
              <figcaption className="text-xs text-muted">
                {act} · {held}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
