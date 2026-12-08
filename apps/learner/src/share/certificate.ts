import type { CertificateText } from '../domain/certificate.ts';

/**
 * The certificate drawn as a picture, for sharing or for an email.
 *
 * The paper version is markup and is printed by the browser; this is the same
 * certificate on a canvas, landscape, so it can be sent somewhere. It is made
 * on the device: the name on it never travels to make the picture.
 *
 * The fonts are read off a live element rather than named here, so the app's
 * own display font is what is drawn.
 */

/** A4 landscape at roughly 150dpi: big enough to print from, small enough to send. */
const WIDTH = 1754;
const HEIGHT = 1240;

export async function renderCertificate(text: CertificateText): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const display = fontStack('--font-display') || 'serif';
  const body = fontStack('--font-bangla') || 'sans-serif';
  await ready(display, body);

  // Paper.
  ctx.fillStyle = '#FBF7EE';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Two gold rules, as on the printed sheet.
  ctx.strokeStyle = '#C8A85C';
  ctx.lineWidth = 4;
  ctx.strokeRect(74, 74, WIDTH - 148, HEIGHT - 148);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(60, 60, WIDTH - 120, HEIGHT - 120);

  const centre = WIDTH / 2;
  ctx.textAlign = 'center';

  let y = 250;

  ctx.font = `76px ${display}`;
  ctx.fillStyle = '#8A6A22';
  ctx.fillText(text.heading, centre, y);
  y += 110;

  ctx.font = `26px ${body}`;
  ctx.fillStyle = '#6B7A72';
  ctx.fillText(text.presentedTo.toUpperCase(), centre, y);
  y += 110;

  if (text.name) {
    ctx.font = `96px ${display}`;
    ctx.fillStyle = '#15241D';
    ctx.fillText(text.name, centre, y);
  } else {
    // No name given: the same ruled line the printed sheet leaves.
    ctx.strokeStyle = '#9AA79F';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(centre - 330, y + 10);
    ctx.lineTo(centre + 330, y + 10);
    ctx.stroke();
  }
  y += 120;

  ctx.font = `32px ${body}`;
  ctx.fillStyle = '#3C4C44';
  for (const line of wrap(ctx, text.forWhat, WIDTH - 520)) {
    ctx.fillText(line, centre, y);
    y += 50;
  }
  y += 30;

  ctx.font = `50px ${display}`;
  ctx.fillStyle = '#8A6A22';
  ctx.fillText(text.place, centre, y);

  // The foot: the day on one side, the app's name on the other.
  ctx.font = `26px ${body}`;
  ctx.fillStyle = '#6B7A72';
  ctx.textAlign = 'left';
  ctx.fillText(text.date, 150, HEIGHT - 150);
  ctx.textAlign = 'right';
  ctx.font = `30px ${display}`;
  ctx.fillStyle = '#8A6A22';
  ctx.fillText(text.mark, WIDTH - 150, HEIGHT - 150);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** The app's own stack for a font variable, read off a live element. */
function fontStack(variable: string): string {
  if (typeof getComputedStyle !== 'function') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
}

/** Gives the fonts a chance to load, and carries on regardless if they do not. */
async function ready(...stacks: string[]): Promise<void> {
  if (!('fonts' in document)) return;
  await Promise.all(
    stacks.map((stack) => document.fonts.load(`40px ${stack}`).catch(() => undefined)),
  );
}

/** Breaks a line to fit, on spaces only. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}
