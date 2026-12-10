import { HERO, PARTS, type Part, type PartName } from './parts.ts';

/**
 * Where every layer of Hudhud sits, and what it turns about.
 *
 * There are no placements in here, and that is the point. Each layer was
 * cut out of assets/hudhud/raw/hero.jpeg and remembers the box it came
 * from, so putting him back together is just drawing each one where it
 * was found. Standing still, the puppet is hero exactly - not a close
 * assembly of his parts, the drawing itself, in pieces that can move.
 *
 * What is written here is only what the drawing cannot say: which layer
 * goes in front of which, and where each one is nailed to him. A joint is
 * a point on him rather than a point on a layer, given in hero's own
 * pixels, and an animation turns the layer about that nail. The head
 * turns at the neck, the crest at its base, a wing at the shoulder, a leg
 * at the hip, the tail where it leaves him, the lower beak at its hinge -
 * so a nod is a nod, and not a head sliding off.
 *
 * Facing left is this same rig under one horizontal flip. There is never
 * a second set of drawings, which would be two things to keep in step.
 */

/** The part of hero worth showing: him, with a little air around him. */
export const VIEW = { x: 384, y: 129, w: 1280, h: 1790 } as const;

/** His feet, where a shadow goes and where a hop lands. */
export const GROUND = 1899;

/** A joint's name, which is what an animation addresses. */
export type Joint =
  | 'crest'
  | 'tail'
  | 'wingFar'
  | 'wingNear'
  | 'legFar'
  | 'legNear'
  | 'body'
  | 'strap'
  | 'bag'
  | 'head'
  | 'beakUpper'
  | 'beakLower'
  | 'browNear'
  | 'browFar'
  | 'eyeNear'
  | 'eyeFar'
  | 'pupilNear'
  | 'pupilFar';

export interface Nailed {
  /** Which layer. */
  readonly part: PartName;
  /** The joint it turns about, in hero's pixels. */
  readonly pivot: readonly [number, number];
}

export const RIG: Record<Joint, Nailed> = {
  crest: { part: 'crest', pivot: [820, 780] },
  tail: { part: 'tail', pivot: [742, 1572] },
  wingFar: { part: 'wing-far', pivot: [1332, 1178] },
  wingNear: { part: 'wing-near', pivot: [892, 1192] },
  legFar: { part: 'leg-far', pivot: [906, 1688] },
  legNear: { part: 'leg-near', pivot: [1152, 1678] },
  body: { part: 'body', pivot: [1000, 1400] },
  strap: { part: 'strap', pivot: [1268, 1122] },
  bag: { part: 'bag', pivot: [878, 1452] },
  head: { part: 'head', pivot: [1000, 1128] },
  beakUpper: { part: 'beak-upper', pivot: [1112, 928] },
  beakLower: { part: 'beak-lower', pivot: [1114, 958] },
  browNear: { part: 'brow-near', pivot: [991, 679] },
  browFar: { part: 'brow-far', pivot: [1308, 678] },
  eyeNear: { part: 'eye-near', pivot: [1018, 835] },
  eyeFar: { part: 'eye-far', pivot: [1313, 807] },
  pupilNear: { part: 'pupil-near', pivot: [1034, 840] },
  pupilFar: { part: 'pupil-far', pivot: [1313, 805] },
};

/**
 * Back to front: the order he is drawn in, and nothing else.
 *
 * Taken from the drawing rather than invented, and it is not the order
 * the parts would be listed in. The crest is in FRONT of the head - its
 * fan is painted over the forehead and its feathers overlap the cheek -
 * while the tail, the far wing and both legs are behind the body, which
 * is why only the shanks show below it. The strap passes under the flap
 * of the bag. The beak hangs off the front of the face, and the eyes sit
 * over the root of the beak, which is how hero has them.
 */
export const ORDER: readonly Joint[] = [
  'tail',
  'wingFar',
  'legFar',
  'legNear',
  'body',
  'wingNear',
  'strap',
  'bag',
  'head',
  'crest',
  'beakLower',
  'beakUpper',
  'browNear',
  'browFar',
  'eyeFar',
  'eyeNear',
  'pupilFar',
  'pupilNear',
];

/** The eyes, for the lids that are drawn rather than cut. */
export const EYES = {
  near: { x: 1018, y: 835, rx: 86, ry: 92 },
  far: { x: 1313, y: 807, rx: 56, ry: 78 },
  /** How far a pupil may wander from where it was drawn. */
  roam: 16,
} as const;

/** The layer as the drawing had it: left, top, width, height, in hero. */
export function boxOf(part: Part): { x: number; y: number; w: number; h: number } {
  const [left, top, right, bottom] = part.at;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export { HERO, PARTS };
