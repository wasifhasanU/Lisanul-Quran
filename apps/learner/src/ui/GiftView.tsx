import { useState } from 'react';
import { APP_NAME } from '../copy.ts';
import { citeAyah } from '../domain/citation.ts';
import { giftName, litTokens, type Gift } from '../domain/gifts.ts';
import { regionNames } from '../domain/journey.ts';
import { renderCard } from '../share/card.ts';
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
 * Four kinds, one shape: a square card on the emerald night with a gold
 * hairline, so the vault reads as one set of things rather than four. Each one
 * can be shared, and sharing is never asked for — the button is simply there
 * (see `src/share/share.ts`).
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
  const { regions } = useApp();

  if (gift.ayah) {
    return <AyahCard ayah={gift.ayah} words={words} language={language} />;
  }

  const place = gift.region ? regionNames(gift.region, regions) : null;
  const title = place ? place[language === 'bn' ? 'bn' : 'en'] : giftName(gift.kind, language);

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
        <div style={{ width: gift.kind === 'feather' ? '17cqw' : '19cqw', aspectRatio: '1' }}>
          {gift.kind === 'feather' ? (
            <Feather size="100%" />
          ) : (
            <Khatam size="100%" fill="foil" inner="rgba(11,36,27,0.3)" />
          )}
        </div>
        <figcaption>
          <p className="font-display text-[color:var(--gold)]" style={{ fontSize: '5cqw' }}>
            {title}
          </p>
          <p
            className="leading-relaxed text-[color:var(--night-muted)]"
            style={{ fontSize: '3.4cqw', marginTop: '1.5cqw' }}
          >
            {gift.because[language === 'bn' ? 'bn' : 'en']}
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
 * The share button.
 *
 * It draws the card as a picture and hands it to the device's share sheet.
 * Nothing is unlocked by pressing it and nothing is lost by never pressing it.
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
  const { regions, surahs } = useApp();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const bn = language === 'bn';

  const citation = gift.ayah
    ? citeAyah(surahs.get(gift.ayah.surah), gift.ayah.surah, gift.ayah.ayah, language)
    : undefined;

  const onShare = async () => {
    setBusy(true);
    setSaved(false);
    try {
      const place = gift.region ? regionNames(gift.region, regions) : null;
      const image = await renderCard({
        shape: gift.kind === 'wallpaper' ? 'story' : 'square',
        ayah: gift.ayah && citation ? { ...litTokens(gift.ayah, words), citation } : undefined,
        title: gift.ayah ? undefined : (place?.[bn ? 'bn' : 'en'] ?? giftName(gift.kind, language)),
        note: gift.ayah ? undefined : gift.because[bn ? 'bn' : 'en'],
        emblem: gift.kind === 'feather' ? 'feather' : 'khatam',
        mark: APP_NAME[language],
      });
      const outcome = await shareCard(image, shareText(gift, language, citation), `${gift.id}.png`);
      if (outcome === 'saved') setSaved(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="text-center">
      <button
        type="button"
        onClick={() => void onShare()}
        disabled={busy}
        data-testid={`share-${gift.id}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-5 py-2 text-sm text-ink disabled:opacity-60"
      >
        <ShareMark />
        {bn ? 'শেয়ার' : 'Share'}
      </button>
      {saved && (
        <p className="mt-2 text-xs text-muted">
          {bn ? 'ছবিটি ডিভাইসে সংরক্ষিত হয়েছে।' : 'Saved to your device.'}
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
