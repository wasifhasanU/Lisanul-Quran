import { useState } from 'react';
import { ACTS, Hudhud, type Act } from '../ui/hudhud/Hudhud.tsx';
import { PROPS, type PropName } from '../ui/hudhud/props.tsx';
import { HERO, VIEW } from '../ui/hudhud/rig.ts';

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
        style={{ width: size * (VIEW.w / VIEW.h) + 24, height: size + 12 }}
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

/** How the puppet is held up against the drawing he was cut out of. */
type Against = 'beside' | 'over' | 'difference';

const TALL = 520;

/**
 * The puppet at rest, against hero.
 *
 * This is the check the whole rebuild turns on: at rest he is not meant
 * to resemble the drawing, he is meant to BE it. `beside` is the honest
 * look, `over` fades one into the other, and `difference` subtracts them,
 * where anything out of place lights up and a match goes black.
 *
 * hero is 2048 square and the puppet's viewBox is a window cut out of it,
 * so lining the two up is arithmetic rather than nudging: scale hero by
 * the same amount the window is scaled, then slide the window's corner to
 * the origin.
 */
function Comparison({ how }: { how: Against }) {
  const scale = TALL / VIEW.h;
  const wide = VIEW.w * scale;
  const drawing = (
    <img
      src="/_hero.jpeg"
      alt="the drawing Hudhud was cut out of"
      style={{
        position: 'absolute',
        width: HERO * scale,
        height: HERO * scale,
        left: -VIEW.x * scale,
        top: -VIEW.y * scale,
        maxWidth: 'none',
      }}
    />
  );
  const puppet = (
    <div style={{ position: 'absolute', inset: 0 }}>
      <Hudhud act="idle" size={TALL} label="the puppet, at rest" />
    </div>
  );

  return (
    <div className="mb-6 rounded-2xl bg-raised p-3">
      <div
        className="flex flex-wrap items-start gap-4"
        style={{ background: how === 'difference' ? '#FFFFFF' : undefined }}
      >
        {how === 'beside' ? (
          <>
            <Pane wide={wide}>{drawing}</Pane>
            <Pane wide={wide}>{puppet}</Pane>
          </>
        ) : (
          <Pane wide={wide}>
            {drawing}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                mixBlendMode: how === 'difference' ? 'difference' : 'normal',
                opacity: how === 'over' ? 0.5 : 1,
              }}
            >
              {puppet}
            </div>
          </Pane>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">
        {how === 'beside'
          ? 'hero on the left, the puppet standing still on the right'
          : how === 'over'
            ? 'the puppet at half strength over hero'
            : 'one subtracted from the other: black is a match'}
      </p>
    </div>
  );
}

function Pane({ wide, children }: { wide: number; children: React.ReactNode }) {
  return (
    <div style={{ position: 'relative', width: wide, height: TALL, overflow: 'hidden' }}>
      {children}
    </div>
  );
}

export function HudhudReview({ onBack }: { onBack: () => void }) {
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [size, setSize] = useState(140);
  const [held, setHeld] = useState<PropName | 'none'>('none');
  const [against, setAgainst] = useState<Against>('beside');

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
          against hero
          <select
            value={against}
            onChange={(event) => setAgainst(event.target.value as Against)}
            className="rounded-lg border border-line bg-transparent px-2 py-1"
          >
            <option value="beside">beside</option>
            <option value="over">over</option>
            <option value="difference">difference</option>
          </select>
        </label>
      </div>

      <Comparison how={against} />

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
