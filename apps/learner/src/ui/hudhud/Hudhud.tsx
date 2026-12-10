import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './hudhud.css';
import { PARTS } from './parts.ts';
import { CANVAS, FACE, ORDER, RIG, type Joint, type Placed } from './rig.ts';

/**
 * Hudhud: one drawing, in pieces, that moves.
 *
 * He used to be a folder of painted poses, one file per thing he could do,
 * and every new thing he might do meant another file to draw and another
 * megabyte to ship. He is a puppet now — thirteen flat shapes cut from the
 * parts sheet, nailed together at his joints, and turned by the stylesheet
 * next door. An act is a word, not an image.
 *
 * Everything that moves is a transform on a <g>, so the browser hands the
 * whole of him to the compositor and the page is never laid out again for a
 * flap of a wing. Nothing swaps a src, so there is nothing to blink.
 *
 * The face is the one part not cut from the sheet, because it has to act:
 * the pupils follow what he is looking at and the lids come down to blink.
 * Both are drawn here from the rig's measurements.
 */

export const ACTS = [
  'idle',
  'walk',
  'hop',
  'fly',
  'land',
  'talk',
  'celebrate',
  'encourage',
  'think',
  'wave',
] as const;

export type Act = (typeof ACTS)[number];

/** The acts that end rather than loop, and how long they take. */
export const ONCE: Partial<Record<Act, number>> = {
  hop: 660,
  land: 780,
  celebrate: 1100,
};

export interface HudhudProps {
  /** What he is doing. Defaults to breathing. */
  act?: Act;
  /** Drawn this many css pixels tall. */
  size?: number;
  /** Facing left is the whole rig mirrored; there is no second drawing. */
  facing?: 'right' | 'left';
  /** Where he is looking, each from -1 to 1. */
  look?: readonly [number, number];
  /** Something held out in a wing. */
  prop?: React.ReactNode;
  className?: string;
  /** Read out to anyone who cannot see him. Without it he is decoration. */
  label?: string;
  onClick?: () => void;
}

/** How tall he is on the canvas, against which `size` is set. */
const RATIO = CANVAS.w / CANVAS.h;

/** His own orange, for an eyelid: a lid is skin, not a grey bar. */
const LID = '#F17A31';

function Piece({ joint, placed }: { joint: Joint; placed: Placed }) {
  const part = PARTS[placed.part];
  const [px, py] = placed.pivot;
  const { x, y, scale, rotate = 0, mirror = false, shade } = placed;

  // The drawing is laid down at its own size and then put where it belongs;
  // mirroring happens about its own middle so a mirrored part keeps its box.
  const middle = (part.w * scale) / 2;
  const inner = mirror
    ? `translate(${x + middle} ${y}) scale(${-scale} ${scale}) translate(${-part.w / 2} 0)`
    : `translate(${x} ${y}) scale(${scale})`;

  return (
    <g className={`hud-joint hud-${joint}`} style={{ ['--pivot' as string]: `${px}px ${py}px` }}>
      <g transform={rotate ? `rotate(${rotate} ${px} ${py})` : undefined}>
        <g transform={inner} opacity={shade}>
          {part.shapes.map((shape, at) => (
            <path key={at} d={shape.d} fill={shape.fill} />
          ))}
        </g>
      </g>
    </g>
  );
}

/**
 * One eye: white, a pupil that wanders, a catchlight, and a lid that comes
 * down over all of it. The lid is clipped to the eye, so a blink is the lid
 * sliding rather than a shape appearing out of nowhere beside his face.
 */
function Eye({
  at,
  look,
  shut,
  id,
}: {
  at: { x: number; y: number; r: number };
  look: readonly [number, number];
  shut: boolean;
  id: string;
}) {
  const tall = at.r * 1.16;
  const pupil = at.r * 0.62;
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <ellipse cx={at.x} cy={at.y} rx={at.r} ry={tall} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <ellipse cx={at.x} cy={at.y} rx={at.r} ry={tall} fill="#F9F7F4" />
        <g
          className="hud-pupil"
          style={{
            transform: `translate(${look[0] * FACE.roam}px, ${look[1] * FACE.roam}px)`,
          }}
        >
          <ellipse cx={at.x} cy={at.y} rx={pupil} ry={pupil * 1.1} fill="#17243A" />
          <circle
            cx={at.x - pupil * 0.34}
            cy={at.y - pupil * 0.44}
            r={pupil * 0.3}
            fill="#F9F7F4"
          />
        </g>
        <rect
          className="hud-lid"
          x={at.x - at.r - 1}
          y={at.y - tall - 1}
          width={at.r * 2 + 2}
          height={tall * 2 + 2}
          fill={LID}
          style={{ transform: `scaleY(${shut ? 1 : 0})` }}
        />
      </g>
      <ellipse
        cx={at.x}
        cy={at.y}
        rx={at.r}
        ry={tall}
        fill="none"
        stroke="#1C1C1C"
        strokeWidth={1.6}
        strokeOpacity={0.22}
      />
    </g>
  );
}

export function Hudhud({
  act = 'idle',
  size = 96,
  facing = 'right',
  look = [0, 0],
  prop,
  className = '',
  label,
  onClick,
}: HudhudProps) {
  const id = useId().replace(/:/g, '');
  const [shut, setShut] = useState(false);
  const blinking = act !== 'fly';
  const timer = useRef<number | undefined>(undefined);

  // Blinks are not on a beat. A bird that blinks every three seconds on the
  // dot reads as a machine, so the wait is random and now and then he does
  // it twice.
  useEffect(() => {
    if (!blinking) return;
    let alive = true;
    const shutEyes = () => {
      if (!alive) return;
      setShut(true);
      timer.current = window.setTimeout(() => {
        if (!alive) return;
        setShut(false);
        const twice = Math.random() < 0.22;
        timer.current = window.setTimeout(shutEyes, twice ? 180 : 2200 + Math.random() * 4200);
      }, 110);
    };
    timer.current = window.setTimeout(shutEyes, 900 + Math.random() * 2600);
    return () => {
      alive = false;
      window.clearTimeout(timer.current);
      setShut(false);
    };
  }, [blinking]);

  // The beak is the one piece that is swapped rather than turned: an open
  // beak is a different shape, not the same shape rotated. While he talks
  // it keeps time; otherwise it is whatever the act asks for.
  const [mouth, setMouth] = useState(false);
  const talking = act === 'talk';
  useEffect(() => {
    if (!talking) return;
    const beat = window.setInterval(() => setMouth((shown) => !shown), 150);
    return () => window.clearInterval(beat);
  }, [talking]);

  // The beat is left where it stopped rather than reset when he stops
  // talking: nothing reads it then, and an effect that reset it would be an
  // effect undoing the work of the one above it.
  const open = talking ? mouth : act === 'celebrate';
  const pieces = useMemo(
    () =>
      ORDER.map((joint) => {
        const placed = RIG[joint];
        if (joint !== 'beak') return { joint, placed };
        return { joint, placed: { ...placed, part: open ? 'beak-open' : 'beak-closed' } as Placed };
      }),
    [open],
  );

  const body = (
    <svg
      viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`}
      width={size * RATIO}
      height={size}
      data-act={act}
      data-testid="hudhud"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`select-none ${className}`}
      style={{ overflow: 'visible' }}
    >
      <g transform={facing === 'left' ? `translate(${CANVAS.w} 0) scale(-1 1)` : undefined}>
        {/* The ruffle and the look-around ride on top of the breathing, so
            each gets its own wrapper rather than fighting for one. */}
        <g
          className="hud-crest-ruffle"
          style={{ transformBox: 'view-box', transformOrigin: '150px 142px' }}
        >
          <Piece joint="crest" placed={RIG.crest} />
        </g>
        {pieces
          .filter(({ joint }) => joint !== 'crest' && joint !== 'head' && joint !== 'beak')
          .map(({ joint, placed }) => (
            <Piece key={joint} joint={joint} placed={placed} />
          ))}
        <g
          className="hud-head-look"
          style={{ transformBox: 'view-box', transformOrigin: '174px 222px' }}
        >
          <Piece joint="head" placed={RIG.head} />
          <Piece
            joint="beak"
            placed={pieces.find((piece) => piece.joint === 'beak')?.placed ?? RIG.beak}
          />
          <Eye at={FACE.far} look={look} shut={shut} id={`${id}-far`} />
          <Eye at={FACE.near} look={look} shut={shut} id={`${id}-near`} />
        </g>
        {prop && <g transform={`translate(${CANVAS.w * 0.13} ${CANVAS.h * 0.58})`}>{prop}</g>}
      </g>
    </svg>
  );

  if (!onClick) return body;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="inline-grid cursor-pointer place-items-center bg-transparent p-0"
    >
      {body}
    </button>
  );
}
