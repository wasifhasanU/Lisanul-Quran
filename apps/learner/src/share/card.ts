import { KHATAM_POINTS } from '../ui/Khatam.tsx';
import { FEATHER_BARBS, FEATHER_BODY, FEATHER_SHAFT } from '../ui/feather.ts';

/**
 * Drawing a gift as a picture, so it can leave the app.
 *
 * The card on screen is ordinary markup — it scales with the learner's text
 * size and can be read by a screen reader. This draws the same card again on a
 * canvas, because what gets shared has to be an image.
 *
 * The Arabic is drawn with the font stack the app itself uses, read off a live
 * element rather than named here, so swapping the Quran font swaps this too
 * (CLAUDE.md rule 3). The text is whatever was stored, split on spaces and
 * nothing else: no letter is changed, no harakat dropped, no word reordered —
 * the line is laid out right to left and each word drawn as it stands.
 */

export interface CardSpec {
  /** Square for a card, tall for a wallpaper. */
  shape: 'square' | 'story';
  /** The ayah, already tokenised, with the indices to light in gold. */
  ayah?: { tokens: string[]; lit: ReadonlySet<number>; citation: string };
  /** A line above the ayah: the name of a place, or of the gift. */
  title?: string;
  /** Why it was given, in the learner's language. */
  note?: string;
  /** The app's own name, small, at the foot. */
  mark: string;
  /** Latin or Bangla: which way round the note reads. */
  rtl?: boolean;
  /** The mark in the middle of a card that has no ayah on it. */
  emblem?: 'khatam' | 'feather';
  /**
   * True when the title *is* the card: a name written out, rather than a line
   * above something else. It is simply given the room an ayah would have.
   */
  grand?: boolean;
}

const SIZES = {
  square: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
} as const;

/** The card as a PNG, or null where the browser cannot draw one. */
export async function renderCard(spec: CardSpec): Promise<Blob | null> {
  const { width, height } = SIZES[spec.shape];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const fonts = await loadFonts();
  const colour = palette();

  // Ground: the emerald night, with the same glow the screens have.
  ctx.fillStyle = colour.bg;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width / 2, 0, 0, width / 2, 0, height * 0.72);
  glow.addColorStop(0, colour.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // The gold hairline frame.
  const inset = Math.round(width * 0.045);
  ctx.strokeStyle = withAlpha(colour.gold, 0.34);
  ctx.lineWidth = 3;
  roundRect(ctx, inset, inset, width - inset * 2, height - inset * 2, 36);
  ctx.stroke();

  const centre = width / 2;
  let y: number;

  if (spec.ayah) {
    // An ayah card: a small ornament at the top, the ayah given the room.
    const top = inset + Math.round(height * 0.07);
    drawKhatam(ctx, centre, top, 54, colour.gold, false);
    y = top + Math.round(height * 0.1);
  } else {
    // Everything else: the emblem and its few words sit together in the
    // middle of the card, the way a stamp sits in the middle of a page.
    const middle = height * 0.46;
    if (spec.emblem === 'feather') drawFeather(ctx, centre, middle - 60, 150, colour.gold);
    else drawKhatam(ctx, centre, middle - 60, 150, colour.gold, true);
    y = middle + 100;
  }

  if (spec.title) {
    ctx.font = `${spec.grand ? 104 : 56}px ${fonts.display}`;
    ctx.fillStyle = colour.gold;
    ctx.textAlign = 'center';
    ctx.direction = 'ltr';
    for (const line of wrapText(ctx, spec.title, width - inset * 2 - 120)) {
      ctx.fillText(line, centre, y);
      y += spec.grand ? 120 : 76;
    }
    y += spec.grand ? 24 : 0;
  }

  if (spec.ayah) {
    const maxWidth = width - inset * 2 - 96;
    ctx.font = `58px ${fonts.quran}`;
    const lines = wrapTokens(ctx, spec.ayah.tokens, maxWidth);
    const lineHeight = 124;
    // The ayah and its citation sit as one block, centred in the room between
    // the ornament at the top and the app's mark at the foot.
    const citation = 106;
    const floor = height - inset - 120 - (spec.note ? 140 : 0);
    const block = lines.length * lineHeight + citation;
    y += Math.max(0, (floor - y - block) / 2) + lineHeight * 0.75;

    for (const line of lines) {
      drawAyahLine(ctx, line, spec.ayah.lit, centre, y, fonts.quran, colour);
      y += lineHeight;
    }

    y += 36;
    ctx.font = `34px ${fonts.display}`;
    ctx.fillStyle = colour.gold;
    ctx.textAlign = 'center';
    ctx.direction = 'ltr';
    ctx.fillText(spec.ayah.citation, centre, y);
    y += 70;
  }

  if (spec.note) {
    ctx.font = `34px ${fonts.body}`;
    ctx.fillStyle = colour.muted;
    ctx.textAlign = 'center';
    ctx.direction = spec.rtl ? 'rtl' : 'ltr';
    for (const line of wrapText(ctx, spec.note, width - inset * 2 - 120)) {
      ctx.fillText(line, centre, y);
      y += 52;
    }
  }

  ctx.font = `28px ${fonts.body}`;
  ctx.fillStyle = withAlpha(colour.gold, 0.7);
  ctx.textAlign = 'center';
  ctx.direction = 'ltr';
  ctx.fillText(spec.mark, centre, height - inset - 44);

  return toBlob(canvas);
}

/** One line of the ayah, laid out right to left, the taught words in gold. */
function drawAyahLine(
  ctx: CanvasRenderingContext2D,
  tokens: Array<{ token: string; index: number; width: number }>,
  lit: ReadonlySet<number>,
  centre: number,
  y: number,
  quran: string,
  colour: Palette,
) {
  ctx.font = `58px ${quran}`;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  const space = ctx.measureText(' ').width;
  const total =
    tokens.reduce((sum, one) => sum + one.width, 0) + space * Math.max(0, tokens.length - 1);

  let right = centre + total / 2;
  for (const { token, index, width } of tokens) {
    // The taught words give off light rather than sitting in a box: a block
    // behind the word would cut across the harakat above and below it.
    if (lit.has(index)) {
      ctx.shadowColor = withAlpha(colour.gold, 0.55);
      ctx.shadowBlur = 28;
      ctx.fillStyle = colour.gold;
    } else {
      ctx.shadowBlur = 0;
      ctx.fillStyle = colour.paper;
    }
    ctx.fillText(token, right, y);
    right -= width + space;
  }
  ctx.shadowBlur = 0;
}

/** Tokens cut into lines that fit, keeping their original positions. */
function wrapTokens(
  ctx: CanvasRenderingContext2D,
  tokens: readonly string[],
  maxWidth: number,
): Array<Array<{ token: string; index: number; width: number }>> {
  const space = ctx.measureText(' ').width;
  const lines: Array<Array<{ token: string; index: number; width: number }>> = [];
  let line: Array<{ token: string; index: number; width: number }> = [];
  let used = 0;

  tokens.forEach((token, index) => {
    const width = ctx.measureText(token).width;
    const extra = line.length === 0 ? width : width + space;
    if (line.length > 0 && used + extra > maxWidth) {
      lines.push(line);
      line = [];
      used = 0;
    }
    line.push({ token, index, width });
    used += line.length === 1 ? width : width + space;
  });

  if (line.length > 0) lines.push(line);
  return lines;
}

/** Plain prose, wrapped on spaces. */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The khatam, from the same sixteen points the app draws everywhere else. */
function drawKhatam(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  gold: string,
  filled: boolean,
) {
  const points = KHATAM_POINTS.split(' ').map((pair) => pair.split(',').map(Number));
  const scale = size / 80;
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    const px = cx + ((x ?? 0) - 40) * scale;
    const py = cy + ((y ?? 0) - 40) * scale;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();

  if (filled) {
    // Beaten gold, as the foil is on screen.
    const foil = ctx.createLinearGradient(
      cx - size / 2,
      cy - size / 2,
      cx + size / 2,
      cy + size / 2,
    );
    foil.addColorStop(0, '#f2dc9f');
    foil.addColorStop(0.52, '#d4af5a');
    foil.addColorStop(1, '#a57a25');
    ctx.fillStyle = foil;
    ctx.fill();
  }
  ctx.strokeStyle = withAlpha(gold, 0.8);
  ctx.lineWidth = 3;
  ctx.stroke();
}

/** The same feather the app draws on screen, from the same paths. */
function drawFeather(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  gold: string,
) {
  if (typeof Path2D !== 'function') return;
  const scale = size / 40;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(scale, scale);
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const body = new Path2D(FEATHER_BODY);
  ctx.fillStyle = withAlpha(gold, 0.22);
  ctx.fill(body);
  ctx.strokeStyle = gold;
  ctx.stroke(body);
  ctx.stroke(new Path2D(FEATHER_SHAFT));

  ctx.strokeStyle = withAlpha(gold, 0.55);
  ctx.lineWidth = 1.1;
  for (const barb of FEATHER_BARBS) ctx.stroke(new Path2D(barb));
  ctx.restore();
}

interface Palette {
  bg: string;
  glow: string;
  gold: string;
  paper: string;
  muted: string;
}

/** The app's own colours, read from the stylesheet rather than repeated here. */
function palette(): Palette {
  const read = (name: string, fallback: string) => {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  };
  return {
    bg: read('--night-bg', '#0b241b'),
    glow: read('--night-glow', '#174a37'),
    gold: read('--gold', '#d9b866'),
    paper: read('--paper-bg', '#f4eee1'),
    muted: read('--night-muted', '#93ac9f'),
  };
}

interface Fonts {
  quran: string;
  display: string;
  body: string;
}

/**
 * The font stacks the app is using, and a wait for them to be ready.
 *
 * Canvas has no `font-display: block`: it draws whatever is loaded at the
 * moment it is asked. So the Arabic face is waited for explicitly — a card
 * drawn in a fallback font would put the harakat in the wrong places.
 */
async function loadFonts(): Promise<Fonts> {
  const fonts: Fonts = {
    quran: probe('font-quran') || "'Amiri Quran', serif",
    display: probe('font-display') || 'Georgia, serif',
    body: probe('font-bangla') || 'system-ui, sans-serif',
  };

  if (typeof document.fonts?.load === 'function') {
    await Promise.all([
      document.fonts.load(`58px ${fonts.quran}`, 'ا'),
      document.fonts.load(`44px ${fonts.display}`),
      document.fonts.load(`34px ${fonts.body}`),
    ]).catch(() => undefined);
    await document.fonts.ready.catch(() => undefined);
  }

  return fonts;
}

/** What a Tailwind font utility resolves to on this device, right now. */
function probe(utility: string): string {
  const span = document.createElement('span');
  span.className = utility;
  span.style.position = 'absolute';
  span.style.visibility = 'hidden';
  document.body.appendChild(span);
  const family = getComputedStyle(span).fontFamily;
  span.remove();
  return family;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, width, height, radius);
  else ctx.rect(x, y, width, height);
}

function withAlpha(colour: string, alpha: number): string {
  const hex = colour.trim();
  if (!/^#([0-9a-f]{6})$/i.test(hex)) return hex;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') return resolve(null);
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
