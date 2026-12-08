import type { CertificateText } from '../domain/certificate.ts';
import { Khatam } from './Khatam.tsx';

/**
 * The certificate, as a page meant for paper (spec 3.3).
 *
 * Landscape, bordered, and printed through the browser's own print dialog —
 * which is where "Save as PDF" lives on every platform the app runs on. That
 * is why there is no PDF library here: the browser already makes a better
 * one than a hand-rolled writer would, it works with no network, and nothing
 * about the learner is sent anywhere to produce it.
 *
 * Everything is sized in millimetres against an A4 landscape sheet, so what
 * is on screen is what comes out of the printer.
 */
export function Certificate({ text }: { text: CertificateText }) {
  return (
    <article
      data-testid="certificate"
      className="certificate-sheet"
      lang={undefined}
      aria-label={text.heading}
    >
      <div className="certificate-frame">
        <div className="certificate-mark">
          <Khatam size="100%" fill="foil" inner="rgba(11,36,27,0.08)" />
        </div>

        <h1 className="certificate-heading">{text.heading}</h1>

        <p className="certificate-label">{text.presentedTo}</p>
        {text.name ? (
          <p className="certificate-name" data-testid="certificate-name">
            {text.name}
          </p>
        ) : (
          // No name given: a ruled line to write one on, rather than a
          // stand-in name that is not anybody's.
          <span className="certificate-rule" data-testid="certificate-blank" />
        )}

        <p className="certificate-for">{text.forWhat}</p>
        <p className="certificate-place">{text.place}</p>

        <footer className="certificate-foot">
          <span>{text.date}</span>
          <span className="certificate-brand">{text.mark}</span>
        </footer>
      </div>
    </article>
  );
}
