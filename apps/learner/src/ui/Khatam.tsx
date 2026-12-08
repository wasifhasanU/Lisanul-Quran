import { useId, type ReactNode } from 'react';

/**
 * The khatam: the eight-pointed star this app is built around.
 *
 * It is the one shape that repeats everywhere — a lesson on the path, the
 * medallion a word sits on, the medal at the end, the tile behind a dark
 * screen — so it is drawn once here and dressed differently by its callers.
 * The geometry is fixed: a 80×80 box with the sixteen points below.
 */

export const KHATAM_POINTS =
  '40,4 50.5,14.5 65.5,14.5 65.5,29.5 76,40 65.5,50.5 65.5,65.5 50.5,65.5 ' +
  '40,76 29.5,65.5 14.5,65.5 14.5,50.5 4,40 14.5,29.5 14.5,14.5 29.5,14.5';

export interface KhatamProps {
  /** A pixel count, or any CSS length the svg takes — '100%', say. */
  size?: number | string;
  /** Flat colour inside the star, or 'foil' for beaten gold. */
  fill?: string | 'foil' | 'none';
  stroke?: string;
  strokeWidth?: number;
  /** A second star drawn inside, the way an ornament is inked twice. */
  inner?: string;
  className?: string;
  /** A number, a tick or an icon, centred in the star. */
  children?: ReactNode;
  title?: string;
}

export function Khatam({
  size = 64,
  fill = 'none',
  stroke,
  strokeWidth = 1.5,
  inner,
  className = '',
  children,
  title,
}: KhatamProps) {
  // Each foil gradient needs its own id, or two stars on one screen share a
  // definition and the second renders unpainted in Safari.
  const gradient = `khatam-foil-${useId()}`;
  const painted = fill === 'foil' ? `url(#${gradient})` : fill;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 80 80"
        width={size}
        height={size}
        aria-hidden={title ? undefined : true}
        role={title ? 'img' : undefined}
        className="absolute inset-0"
      >
        {title && <title>{title}</title>}
        {fill === 'foil' && (
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F2DC9F" />
              <stop offset="52%" stopColor="#D4AF5A" />
              <stop offset="100%" stopColor="#A57A25" />
            </linearGradient>
          </defs>
        )}
        <polygon
          points={KHATAM_POINTS}
          fill={painted}
          stroke={stroke}
          strokeWidth={stroke ? strokeWidth : undefined}
          strokeLinejoin="round"
        />
        {inner && (
          <polygon
            points={KHATAM_POINTS}
            fill="none"
            stroke={inner}
            strokeWidth={0.8}
            strokeLinejoin="round"
            transform="translate(40 40) scale(0.72) translate(-40 -40)"
          />
        )}
      </svg>
      {children !== undefined && (
        <span className="relative flex items-center justify-center leading-none">{children}</span>
      )}
    </span>
  );
}

/** The tick inside a finished lesson: a thin line mark, not a glyph. */
export function Tick({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none">
      <path
        d="M5 12.5 10 17.5 19 7"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A mushaf, for a surah a learner has finished. */
export function BookMark({ size = 18, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none">
      <path
        d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13Z"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path
        d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5v-13Z"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
}
