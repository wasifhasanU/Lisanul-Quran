import { useState } from 'react';
import { APP_NAME } from '../copy.ts';
import { isWholeJourney, wholeJourneyName } from '../domain/certificate.ts';
import { citeAyah } from '../domain/citation.ts';
import { giftName, litTokens, type Gift, type GiftKind } from '../domain/gifts.ts';
import { regionNames } from '../domain/journey.ts';
import { mayEmail, sharedName } from '../domain/learner.ts';
import { renderCard } from '../share/card.ts';
import { sendGift } from '../share/post.ts';
import { shareCard, shareText } from '../share/share.ts';
import { useApp } from '../store/app.tsx';
import { AyahCard } from './AyahCard.tsx';
import { FEATHER_BARBS, FEATHER_BODY, FEATHER_SHAFT } from './feather.ts';
import { Khatam } from './Khatam.tsx';
import type { LearnerWord } from '../data/types.ts';
import type { Language } from '../data/types.ts';

/**
 * A gift, shown.
 *
 * Six kinds, one shape: a square card on the emerald night with a gold
 * hairline, so the vault reads as one set of things rather than six. Each one
 * can be shared, and sharing is never asked for — the button is simply there
 * (see `src/share/share.ts`).
 *
 * Two of them carry the learner's own name. A certificate is a sheet of paper
 * and gets its own screen (`screens/CertificateView.tsx`); the name in
 * calligraphy is written straight onto the card here. Both read the name off
 * the device through `sharedName`, so a child's card carries a first name and
 * never a full one.
 */

export function GiftFace({
  gift,
  words,
  language,
}: {
  gift: Gift;
  /** The words the gift was given for, for lighting an ayah card. */
  words: readonly LearnerWord[];
  language: Language;
}) {
  const { regions, settings } = useApp();

  if (gift.ayah) {
    return <AyahCard ayah={gift.ayah} words={words} language={language} />;
  }

  const bn = language === 'bn';
  const place = gift.region ? regionNames(gift.region, regions) : null;
  const written = sharedName(settings.details);
  // The name card is the name: where one has been given it stands in place of
  // the name of the place. Where none has, the card says so plainly rather
  // than writing something nobody asked for.
  const title =
    gift.kind === 'name'
      ? written || giftName(gift.kind, language)
      : isWholeJourney(gift)
        ? // Earned in the last place, but not for it.
          wholeJourneyName(language)
        : place
          ? place[bn ? 'bn' : 'en']
          : giftName(gift.kind, language);
  const note =
    gift.kind === 'name' && !written
      ? bn
        ? 'সেটিংসে নাম যোগ করলে এখানে লেখা হবে।'
        : 'Add a name in Settings and it is written here.'
      : gift.because[bn ? 'bn' : 'en'];

  return (
    <figure
      data-testid={`gift-face-${gift.kind}`}
      className="tone-dark relative aspect-square w-full overflow-hidden rounded-3xl"
      // Sized against the card's own width, like an ayah card: the same card
      // reads right as a thumbnail and full width.
      style={{ background: 'var(--night-bg)', containerType: 'inline-size' }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 50% -10%, var(--night-glow) 0%, transparent 62%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute rounded-[6cqw] border"
        style={{
          inset: '3.5cqw',
          borderColor: 'color-mix(in srgb, var(--gold) 34%, transparent)',
        }}
      />
      <div
        className="relative flex h-full flex-col items-center justify-center text-center"
        style={{ padding: '8cqw 9cqw', gap: '4cqw' }}
      >
        <div style={{ width: emblemWidth(gift.kind), aspectRatio: '1' }}>
          {gift.kind === 'feather' ? (
            <Feather size="100%" />
          ) : gift.kind === 'certificate' ? (
            <Sheet size="100%" />
          ) : (
            <Khatam size="100%" fill="foil" inner="rgba(11,36,27,0.3)" />
          )}
        </div>
        <figcaption>
          <p
            className="font-display text-[color:var(--gold)]"
            style={{ fontSize: gift.kind === 'name' && written ? '8cqw' : '5cqw' }}
          >
            {title}
          </p>
          <p
            className="leading-relaxed text-[color:var(--night-muted)]"
            style={{ fontSize: '3.4cqw', marginTop: '1.5cqw' }}
          >
            {note}
          </p>
        </figcaption>
        <p className="eyebrow text-[color:var(--night-muted)]" style={{ fontSize: '2.5cqw' }}>
          {APP_NAME[language]}
        </p>
      </div>
    </figure>
  );
}

/**
 * The share button, and for a poster the one way to email it.
 *
 * Sharing draws the card as a picture and hands it to the device's share
 * sheet. Nothing is unlocked by pressing it and nothing is lost by never
 * pressing it.
 *
 * A wallpaper is a poster: it is tall, it is the one gift somebody might want
 * off the phone and onto a wall, and the spec says email is only for the big
 * ones (3.3). The button for it appears only once an address has been given
 * and, for a child, a parent has agreed — and only ever sends on a tap.
 */
export function ShareGift({
  gift,
  words,
  language,
}: {
  gift: Gift;
  words: readonly LearnerWord[];
  language: Language;
}) {
  const { regions, surahs, settings } = useApp();
  const [busy, setBusy] = useState<'none' | 'sharing' | 'sending'>('none');
  const [said, setSaid] = useState<string | null>(null);
  const bn = language === 'bn';

  const citation = gift.ayah
    ? citeAyah(surahs.get(gift.ayah.surah), gift.ayah.surah, gift.ayah.ayah, language)
    : undefined;
  const written = sharedName(settings.details);
  const poster = gift.kind === 'wallpaper';
  const address = settings.details.email;

  /** The card as a picture, exactly as it reads on screen. */
  const picture = async () => {
    const place = gift.region ? regionNames(gift.region, regions) : null;
    const title =
      gift.kind === 'name'
        ? written || giftName(gift.kind, language)
        : isWholeJourney(gift)
          ? wholeJourneyName(language)
          : (place?.[bn ? 'bn' : 'en'] ?? giftName(gift.kind, language));
    return renderCard({
      shape: poster ? 'story' : 'square',
      ayah: gift.ayah && citation ? { ...litTokens(gift.ayah, words), citation } : undefined,
      title: gift.ayah ? undefined : title,
      note: gift.ayah ? undefined : gift.because[bn ? 'bn' : 'en'],
      grand: gift.kind === 'name' && written !== '',
      emblem: gift.kind === 'feather' ? 'feather' : 'khatam',
      mark: APP_NAME[language],
    });
  };

  const onShare = async () => {
    setBusy('sharing');
    setSaid(null);
    try {
      const outcome = await shareCard(
        await picture(),
        shareText(gift, language, citation),
        `${gift.id}.png`,
      );
      if (outcome === 'saved') {
        setSaid(bn ? 'ছবিটি ডিভাইসে সংরক্ষিত হয়েছে।' : 'Saved to your device.');
      }
    } finally {
      setBusy('none');
    }
  };

  const onEmail = async () => {
    setBusy('sending');
    setSaid(null);
    try {
      const outcome = await sendGift({
        kind: 'poster',
        to: address,
        subject: giftName(gift.kind, language),
        filename: `${gift.id}.png`,
        image: await picture(),
        language,
      });
      setSaid(
        outcome === 'sent'
          ? bn
            ? `পাঠানো হয়েছে ${address}-এ।`
            : `Sent to ${address}.`
          : bn
            ? 'এখনই পাঠানো যাচ্ছে না। ছবি হিসেবে সংরক্ষণ করতে পারেন।'
            : 'It cannot be sent right now. You can save it as a picture instead.',
      );
    } finally {
      setBusy('none');
    }
  };

  return (
    <div className="text-center">
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => void onShare()}
          disabled={busy !== 'none'}
          data-testid={`share-${gift.id}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-5 py-2 text-sm text-ink disabled:opacity-60"
        >
          <ShareMark />
          {bn ? 'শেয়ার' : 'Share'}
        </button>

        {poster && mayEmail(settings.details) && (
          <button
            type="button"
            onClick={() => void onEmail()}
            disabled={busy !== 'none'}
            data-testid={`email-${gift.id}`}
            className="inline-flex min-h-11 items-center rounded-full border border-line px-5 py-2 text-sm text-ink disabled:opacity-60"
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
        <p className="mt-2 text-xs text-muted" data-testid={`said-${gift.id}`}>
          {said}
        </p>
      )}

      {gift.kind === 'name' && !written && (
        <p className="mt-3 text-[11px] leading-relaxed text-muted" data-testid="name-missing">
          {bn
            ? 'সেটিংসে নাম যোগ করুন — তারপর এই কার্ডে নামটি লেখা হবে।'
            : 'Add a name in Settings and this card carries it.'}
        </p>
      )}
    </div>
  );
}

function ShareMark() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="none" aria-hidden="true">
      <path
        d="M12 3.5v11M12 3.5 8.5 7M12 3.5 15.5 7M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** How much room each emblem wants, as a share of the card's own width. */
function emblemWidth(kind: GiftKind): string {
  if (kind === 'feather') return '17cqw';
  if (kind === 'certificate') return '22cqw';
  if (kind === 'name') return '13cqw';
  return '19cqw';
}

/**
 * A sheet of paper with a seal on it: the mark for a certificate.
 *
 * Drawn here rather than taken from an icon set, like the rest of the app's
 * marks — a certificate is a page with two rules and something stamped at the
 * foot, and that is all this is.
 */
export function Sheet({ size = 40 }: { size?: number | string }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} fill="none" aria-hidden="true">
      <rect
        x="7.5"
        y="4.5"
        width="25"
        height="31"
        rx="2"
        fill="var(--gold)"
        fillOpacity="0.16"
        stroke="var(--gold)"
        strokeWidth="1.4"
      />
      <path
        d="M12.5 12.5h15M12.5 17h15M12.5 21.5h9"
        stroke="var(--gold)"
        strokeOpacity="0.7"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="27" cy="28" r="4.2" fill="var(--gold)" fillOpacity="0.3" />
      <circle cx="27" cy="28" r="4.2" stroke="var(--gold)" strokeWidth="1.3" />
    </svg>
  );
}

/** A feather, in gold. Hudhud's, for a streak brought back. */
export function Feather({ size = 40 }: { size?: number | string }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} fill="none" aria-hidden="true">
      <path
        d={FEATHER_BODY}
        fill="var(--gold)"
        fillOpacity="0.22"
        stroke="var(--gold)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d={FEATHER_SHAFT} stroke="var(--gold)" strokeWidth="1.4" strokeLinecap="round" />
      {FEATHER_BARBS.map((barb) => (
        <path
          key={barb}
          d={barb}
          stroke="var(--gold)"
          strokeOpacity="0.55"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
