import { useEffect, useId, useRef, useState } from 'react';
import './hudhud.css';
import { PARTS } from './parts.ts';
import { EYES, ORDER, RIG, VIEW, boxOf, type Joint } from './rig.ts';

/**
 * Hudhud: one drawing, in layers, that moves.
 *
 * He used to be a folder of painted poses, one file per thing he could do,
 * and every new thing he might do meant another drawing and another
 * megabyte to ship. He is a puppet now - the layers of hero.jpeg, each
 * nailed to him at a joint and turned by the stylesheet next door. An act
 * is a word rather than an image.
 *
 * Every layer is drawn in the box it was cut from, so standing still he is
 * hero exactly: the same shapes at the same sizes in the same places, with
 * the same things in front of the same other things. Nothing here is
 * positioned by eye, because nothing here is positioned at all.
 *
 * Everything that moves is a transform on a <g>, so the browser hands the
 * whole of him to the compositor and the page is never laid out again for
 * a flap of a wing. Nothing swaps a src, so there is nothing to blink.
 *
 * The lids are the one thing drawn rather than cut, because hero has his
 * eyes open and there is no such thing as a cut-out of a blink.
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

const RATIO = VIEW.w / VIEW.h;

/** His own orange, for an eyelid: a lid is skin, not a grey bar. */
const LID = '#F27E36';

/** The joints that belong to the head and travel with it when it turns. */
const OF_HEAD = new Set<Joint>([
  'head',
  'beakLower',
  'beakUpper',
  'browNear',
  'browFar',
  'eyeNear',
  'eyeFar',
  'pupilNear',
  'pupilFar',
]);

function Piece({ joint, children }: { joint: Joint; children?: React.ReactNode }) {
  const nailed = RIG[joint];
  const part = PARTS[nailed.part];
  const box = boxOf(part);
  const [px, py] = nailed.pivot;

  // The layer is put back in the box it was cut from. The scale is only
  // ever the traced drawing's own size against that box - it is not a
  // choice, which is why he cannot drift out of proportion.
  //
  // Anything passed in rides inside the same joint and so moves with it:
  // that is how the face hangs off the head. A nod has to take the eyes,
  // the brows and the beak with it, and a head that left them behind
  // would be a horror rather than a bird.
  return (
    <g className={`hud-joint hud-${joint}`} style={{ ['--pivot' as string]: `${px}px ${py}px` }}>
      <g transform={`translate(${box.x} ${box.y}) scale(${box.w / part.w} ${box.h / part.h})`}>
        {part.shapes.map((shape, at) => (
          <path key={at} d={shape.d} fill={shape.fill} />
        ))}
      </g>
      {children}
    </g>
  );
}

/**
 * A lid, clipped to its eye, so a blink is the lid coming down over the
 * eye rather than an orange shape appearing beside his face.
 */
function Lid({
  at,
  shut,
  id,
}: {
  at: { x: number; y: number; rx: number; ry: number };
  shut: boolean;
  id: string;
}) {
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <ellipse cx={at.x} cy={at.y} rx={at.rx + 2} ry={at.ry + 2} />
        </clipPath>
      </defs>
      <rect
        className="hud-lid"
        clipPath={`url(#${id})`}
        x={at.x - at.rx - 3}
        y={at.y - at.ry - 3}
        width={at.rx * 2 + 6}
        height={at.ry * 2 + 6}
        fill={LID}
        style={{
          transform: `scaleY(${shut ? 1 : 0})`,
          transformOrigin: `${at.x}px ${at.y - at.ry}px`,
        }}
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

  // Blinks are not on a beat. A bird that blinks every three seconds on
  // the dot reads as a machine, so the wait is random and now and then he
  // does it twice.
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

  const roam = `translate(${look[0] * EYES.roam}px, ${look[1] * EYES.roam}px)`;

  const body = (
    <svg
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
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
      <g
        transform={
          facing === 'left' ? `translate(${VIEW.x * 2 + VIEW.w} 0) scale(-1 1)` : undefined
        }
      >
        {ORDER.filter((joint) => joint !== 'crest' && !OF_HEAD.has(joint)).map((joint) => (
          <Piece key={joint} joint={joint} />
        ))}
        <g
          className="hud-head-look"
          style={{ transformBox: 'view-box', transformOrigin: '1000px 1128px' }}
        >
          <Piece joint="head">
            <Piece joint="beakLower" />
            <Piece joint="beakUpper" />
            <Piece joint="browNear" />
            <Piece joint="browFar" />
            <Piece joint="eyeFar" />
            <Piece joint="eyeNear" />
            {/* The pupils are cut layers like any other, so they travel
                without being redrawn; only where they travel to is code. */}
            <g className="hud-pupil" style={{ transform: roam }}>
              <Piece joint="pupilFar" />
              <Piece joint="pupilNear" />
            </g>
            <Lid at={EYES.far} shut={shut} id={`${id}-far`} />
            <Lid at={EYES.near} shut={shut} id={`${id}-near`} />
          </Piece>
          {/* The crest comes last of the head's own pieces because hero
              paints it over the forehead, not behind it - and it sits
              inside the head so that a nod takes it along. The ruffle
              rides on top of whatever the act is already doing, so each
              gets a wrapper rather than the two fighting over one
              transform. */}
          <g
            className="hud-crest-ruffle"
            style={{ transformBox: 'view-box', transformOrigin: '820px 780px' }}
          >
            <Piece joint="crest" />
          </g>
        </g>
        {prop && <g transform="translate(430 1240) scale(3.4)">{prop}</g>}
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
