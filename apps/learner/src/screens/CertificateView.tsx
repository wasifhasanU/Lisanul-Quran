import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { APP_NAME, copy } from '../copy.ts';
import { certificateFilename, certificateText } from '../domain/certificate.ts';
import { giftName, type Gift } from '../domain/gifts.ts';
import { regionNames } from '../domain/journey.ts';
import { emailBlocker, mayEmail } from '../domain/learner.ts';
import { renderCertificate } from '../share/certificate.ts';
import { sendGift } from '../share/post.ts';
import { shareCard } from '../share/share.ts';
import { useApp } from '../store/app.tsx';
import { Certificate } from '../ui/Certificate.tsx';
import { Screen } from '../ui/Screen.tsx';

/**
 * A certificate, opened (spec 3.3).
 *
 * Three things can be done with it, and all three are the learner's to choose:
 * printed on paper, kept as a picture, or sent to an inbox. Nothing happens on
 * its own — a certificate is never emailed because something was finished,
 * only because somebody asked for it.
 *
 * Printing goes through the browser's own dialog, which is where "Save as PDF"
 * lives. Nothing about the learner is sent anywhere to produce either the
 * paper or the picture: both are made on the device.
 */
export function CertificateView({ gift, onBack }: { gift: Gift; onBack: () => void }) {
  const { settings, regions } = useApp();
  const language = settings.language;
  const bn = language === 'bn';
  const sheet = useRef<HTMLDivElement>(null);

  const [printing, setPrinting] = useState(false);
  const [busy, setBusy] = useState<'none' | 'saving' | 'sending'>('none');
  const [said, setSaid] = useState<string | null>(null);

  const place = gift.region ? regionNames(gift.region, regions) : null;
  const text = certificateText({
    gift,
    details: settings.details,
    language,
    placeName: place ? place[bn ? 'bn' : 'en'] : '',
    appName: APP_NAME[language],
  });

  // The sheet is 297mm wide; on a phone it is simply scaled down to fit.
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => {
      const room = sheet.current?.parentElement?.clientWidth ?? 0;
      // 297mm at 96dpi, which is what the browser lays the sheet out at.
      const sheetWidth = (297 / 25.4) * 96;
      setScale(room > 0 ? Math.min(room / sheetWidth, 1) : 1);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // Printing: the sheet goes on the body on its own, the dialog opens, and it
  // comes off again however the dialog was closed.
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done);
    const timer = setTimeout(() => {
      window.print();
    }, 50);
    return () => {
      window.removeEventListener('afterprint', done);
      clearTimeout(timer);
    };
  }, [printing]);

  const asPicture = async () => {
    setBusy('saving');
    setSaid(null);
    try {
      const image = await renderCertificate(text);
      const outcome = await shareCard(image, text.heading, certificateFilename(gift));
      if (outcome === 'saved') setSaid(bn ? 'ডিভাইসে সংরক্ষিত।' : 'Saved to your device.');
      if (outcome === 'unavailable') {
        setSaid(bn ? 'এই ডিভাইসে সম্ভব নয়।' : 'This device cannot do that.');
      }
    } finally {
      setBusy('none');
    }
  };

  const email = async () => {
    setBusy('sending');
    setSaid(null);
    try {
      const image = await renderCertificate(text);
      const outcome = await sendGift({
        kind: 'certificate',
        to: settings.details.email,
        subject: text.heading,
        filename: certificateFilename(gift),
        image,
        language,
      });
      setSaid(
        outcome === 'sent'
          ? bn
            ? `পাঠানো হয়েছে ${settings.details.email}-এ।`
            : `Sent to ${settings.details.email}.`
          : bn
            ? 'এখনই পাঠানো যাচ্ছে না। সনদটি সংরক্ষণ করে রাখতে পারেন।'
            : 'It cannot be sent right now. You can save it instead.',
      );
    } finally {
      setBusy('none');
    }
  };

  const blocker = emailBlocker(settings.details);

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      {/* The sheet says its own heading; this one names the thing being
          looked at, so the two are not the same words twice. */}
      <h1 className="font-display text-xl">{giftName('certificate', language)}</h1>
      <p className="mt-1 text-xs text-muted">{text.place}</p>

      {/* The sheet itself, scaled to whatever room the screen has. */}
      <div
        className="mt-5 overflow-hidden rounded-xl border border-line"
        style={{ height: `${210 * (scale * (96 / 25.4))}px` }}
      >
        <div ref={sheet} style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <Certificate text={text} />
        </div>
      </div>

      {!text.name && (
        <p className="mt-3 text-[11px] leading-relaxed text-muted" data-testid="no-name-note">
          {bn
            ? 'নাম দেওয়া হয়নি, তাই নামের জায়গাটি ফাঁকা রাখা হয়েছে — সেটিংসে নাম যোগ করতে পারেন, বা হাতে লিখে নিতে পারেন।'
            : 'No name given, so the line is left blank — add one in Settings, or write it in by hand.'}
        </p>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => setPrinting(true)}
          data-testid="print-certificate"
          className="min-h-11 rounded-full border border-line px-5 py-2 text-sm"
        >
          {bn ? 'প্রিন্ট বা PDF' : 'Print or save as PDF'}
        </button>

        <button
          type="button"
          onClick={() => void asPicture()}
          disabled={busy !== 'none'}
          data-testid="share-certificate"
          className="min-h-11 rounded-full border border-line px-5 py-2 text-sm disabled:opacity-60"
        >
          {bn ? 'ছবি হিসেবে' : 'As a picture'}
        </button>

        {mayEmail(settings.details) && (
          <button
            type="button"
            onClick={() => void email()}
            disabled={busy !== 'none'}
            data-testid="email-certificate"
            className="min-h-11 rounded-full border border-line px-5 py-2 text-sm disabled:opacity-60"
          >
            {busy === 'sending'
              ? bn
                ? 'পাঠানো হচ্ছে…'
                : 'Sending…'
              : bn
                ? 'ইমেইলে পাঠান'
                : 'Email it'}
          </button>
        )}
      </div>

      {said && (
        <p className="mt-3 text-center text-xs text-muted" data-testid="certificate-said">
          {said}
        </p>
      )}

      {blocker !== 'none' && (
        <p
          className="mt-4 text-center text-[11px] leading-relaxed text-muted"
          data-testid="email-blocked"
        >
          {blocker === 'who'
            ? bn
              ? 'ইমেইলে পাঠাতে চাইলে সেটিংসে ঠিকানা যোগ করুন।'
              : 'To email it, add an address in Settings.'
            : blocker === 'address'
              ? bn
                ? 'ইমেইলে পাঠাতে একটি ঠিকানা দরকার — সেটিংসে যোগ করুন।'
                : 'Emailing needs an address — add one in Settings.'
              : bn
                ? 'শিশুর অ্যাকাউন্টে ইমেইল পাঠানোর আগে অভিভাবকের সম্মতি দরকার।'
                : 'A child’s account needs a parent’s consent before anything is emailed.'}
        </p>
      )}

      {printing &&
        createPortal(
          <div className="printing">
            <Certificate text={text} />
          </div>,
          document.body,
        )}
    </Screen>
  );
}
