import { PARTS, type PartName } from './parts.ts';

/**
 * Where every piece of Hudhud sits, and what it turns about.
 *
 * He is built once, in the three-quarter view facing right, matching the
 * second figure on the character sheet. Facing left is this same rig with
 * one horizontal flip around the middle — never a second set of drawings,
 * which would be two things to keep in step.
 *
 * A joint is a point in the canvas, not in the piece: `pivot` is where the
 * piece is nailed to him, given in canvas units, and an animation turns the
 * piece about that nail. The head turns at the neck, the crest at its base,
 * a wing at the shoulder, a leg at the hip, the tail where it leaves him
 * and the beak at the face — so a nod is a nod and not a head sliding off.
 *
 * The canvas is 300 x 450 with his feet on the floor at y = 438 and the
 * crest clearing the top at y = 6. Everything is in those units, so one
 * number — the size he is drawn at — scales all of him.
 */

export const CANVAS = { w: 300, h: 450 } as const;

/** His feet, where a shadow goes and where a hop lands. */
export const GROUND = 438;

export interface Placed {
  /** Which drawing. */
  readonly part: PartName;
  /** Top-left of the drawing, in canvas units. */
  readonly x: number;
  readonly y: number;
  /** How much of the drawing's own size to use. */
  readonly scale: number;
  /** The joint, in canvas units. */
  readonly pivot: readonly [number, number];
  /** Turned this much before anything animates it. */
  readonly rotate?: number;
  /** Drawn mirrored, for the far side of a pair. */
  readonly mirror?: boolean;
  /** Dimmed, for a limb on the far side of him. */
  readonly shade?: number;
}

/** A joint's name, which is what an animation addresses. */
export type Joint =
  | 'tail'
  | 'wingFar'
  | 'wingNear'
  | 'legFar'
  | 'legNear'
  | 'body'
  | 'strap'
  | 'head'
  | 'crest'
  | 'beak'
  | 'bag';

export const RIG: Record<Joint, Placed> = {
  tail: { part: 'tail', x: 0, y: 332, scale: 0.46, pivot: [88, 348], rotate: -6 },
  wingFar: {
    part: 'wing-far',
    x: 182,
    y: 244,
    scale: 0.45,
    pivot: [198, 258],
    rotate: 34,
    shade: 0.82,
  },
  legFar: { part: 'leg', x: 86, y: 360, scale: 0.72, pivot: [113, 368], shade: 0.86 },
  legNear: { part: 'leg', x: 140, y: 360, scale: 0.72, pivot: [167, 368] },
  body: { part: 'body', x: 66, y: 205, scale: 0.75, pivot: [158, 300] },
  wingNear: { part: 'wing-near', x: 0, y: 262, scale: 0.52, pivot: [148, 272] },
  strap: { part: 'strap', x: 139, y: 248, scale: 0.55, pivot: [225, 252] },
  bag: { part: 'bag', x: 81, y: 331, scale: 0.55, pivot: [118, 338] },
  head: { part: 'head', x: 76, y: 46, scale: 0.8, pivot: [160, 240] },
  crest: { part: 'crest', x: 26, y: 2, scale: 0.78, pivot: [150, 150] },
  beak: { part: 'beak-closed', x: 166, y: 184, scale: 0.77, pivot: [172, 200] },
};

/** Back to front. The order he is drawn in, and nothing else. */
export const ORDER: readonly Joint[] = [
  'crest',
  'tail',
  'wingFar',
  'legFar',
  'legNear',
  'body',
  'strap',
  'bag',
  'wingNear',
  'head',
  'beak',
];

/**
 * The face, which is drawn rather than cut: it has to blink and look.
 *
 * Both eyes are on the side of his head we can see, which is how a face in
 * three-quarter is drawn — the far one pushed out towards the edge, smaller,
 * and sitting over the root of the beak. Measured off the character sheet.
 */
export const FACE = {
  near: { x: 149, y: 177, r: 20 },
  far: { x: 220, y: 171, r: 13 },
  /** How far a pupil may wander from the middle of its eye. */
  roam: 5,
} as const;

export function partBox(placed: Placed): { w: number; h: number } {
  const part = PARTS[placed.part];
  return { w: part.w * placed.scale, h: part.h * placed.scale };
}
