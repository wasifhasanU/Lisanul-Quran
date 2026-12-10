/**
 * The few things Hudhud carries.
 *
 * Flat, in his own palette, drawn at the scale of his canvas so a wing can
 * hold one without any arithmetic at the call site. They are deliberately
 * plain: he is the character, and a prop that competes with him is a prop
 * drawn wrong.
 *
 * Nothing here carries meaning of its own. A letter has no writing on it
 * and a book has no words in it — anything a learner reads comes from the
 * database, never from a drawing.
 */

const ORANGE = '#F2792F';
const CREAM = '#F7EFE1';
const CREAM_SHADE = '#E8CEAE';
const GREEN = '#186040';
const GOLD = '#D8B45C';
const INK = '#1C1C1C';

/** A folded letter, for the day's word or a note from a friend. */
function Letter() {
  return (
    <g>
      <rect x={0} y={6} width={76} height={54} rx={6} fill={CREAM} />
      <path d="M0 12 L38 40 L76 12" fill="none" stroke={CREAM_SHADE} strokeWidth={4} />
      <rect
        x={0}
        y={6}
        width={76}
        height={54}
        rx={6}
        fill="none"
        stroke={INK}
        strokeOpacity={0.18}
        strokeWidth={2}
      />
    </g>
  );
}

/** One of his own, for a word kept. */
function Feather() {
  return (
    <g>
      <path
        d="M58 2C62 18 54 40 36 54C24 63 12 66 2 66C6 48 16 28 32 14C40 7 49 3 58 2Z"
        fill={CREAM}
      />
      <path d="M58 2C44 20 26 42 2 66" fill="none" stroke={ORANGE} strokeWidth={4} />
      <path d="M50 10C44 26 34 42 18 56" fill="none" stroke={CREAM_SHADE} strokeWidth={3} />
    </g>
  );
}

/** A gift, for what one learner sets aside for another. */
function Gift() {
  return (
    <g>
      <rect x={2} y={20} width={64} height={46} rx={5} fill={GREEN} />
      <rect x={0} y={12} width={68} height={14} rx={4} fill="#1F7A52" />
      <rect x={28} y={12} width={12} height={54} fill={GOLD} />
      <path d="M34 12C28 0 14 2 18 12" fill="none" stroke={GOLD} strokeWidth={5} />
      <path d="M34 12C40 0 54 2 50 12" fill="none" stroke={GOLD} strokeWidth={5} />
    </g>
  );
}

/** A book, closed. Nothing is written in it. */
function Book() {
  return (
    <g>
      <rect x={0} y={4} width={70} height={56} rx={5} fill={GREEN} />
      <rect x={6} y={10} width={58} height={44} rx={3} fill={CREAM} />
      <rect x={32} y={4} width={6} height={56} fill="#124A32" />
      <rect
        x={0}
        y={4}
        width={70}
        height={56}
        rx={5}
        fill="none"
        stroke={INK}
        strokeOpacity={0.2}
        strokeWidth={2}
      />
    </g>
  );
}

/** A little flag, for a run of days kept up. */
function Flag() {
  return (
    <g>
      <rect x={0} y={0} width={5} height={74} rx={2.5} fill="#8A6A32" />
      <path d="M5 4H62L48 24L62 44H5Z" fill={ORANGE} />
      <path
        d="M5 4H62L48 24L62 44H5Z"
        fill="none"
        stroke={INK}
        strokeOpacity={0.15}
        strokeWidth={2}
      />
    </g>
  );
}

export const PROPS = {
  letter: <Letter />,
  feather: <Feather />,
  gift: <Gift />,
  book: <Book />,
  flag: <Flag />,
} as const;

export type PropName = keyof typeof PROPS;
