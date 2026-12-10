import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { PROPS } from '../ui/hudhud/props.tsx';
import { useState } from 'react';
import { digits } from '../copy.ts';
import { giftName, newestFirst, passport, type Gift } from '../domain/gifts.ts';
import { placesInOrder } from '../domain/journey.ts';
import { useApp } from '../store/app.tsx';
import { CertificateView } from './CertificateView.tsx';
import { GiveView } from './GiveView.tsx';
import { GiftFace, ShareGift } from '../ui/GiftView.tsx';
import { Khatam } from '../ui/Khatam.tsx';
import { Screen } from '../ui/Screen.tsx';
import { copy } from '../copy.ts';

/**
 * The Gift Vault, and the Journey Passport inside it (spec 3.3).
 *
 * Everything here is the learner's: it was given for something they finished,
 * it is kept on their own device, and it keeps working with no network
 * (CLAUDE.md rule 5). Nothing in the vault can be bought and nothing is locked
 * behind sharing.
 */
export function Vault({ onBack }: { onBack: () => void }) {
  const { gifts, regions, settings, words, markGiftSeen } = useApp();
  const language = settings.language;
  const bn = language === 'bn';
  const [open, setOpen] = useState<Gift | null>(null);

  const places = placesInOrder(regions, language);
  const stamps = passport(places, gifts);
  const stamped = stamps.filter((stamp) => stamp.gift).length;
  const kept = newestFirst(gifts);
  /** The words a gift was given for, so a thumbnail lights the right ones. */
  const taughtBy = (gift: Gift) => {
    const ids = new Set(gift.wordIds);
    return words.filter((word) => ids.has(word.id));
  };

  const show = (gift: Gift) => {
    setOpen(gift);
    void markGiftSeen(gift.id);
  };

  // A certificate is a sheet of paper rather than a card, so it gets the
  // screen it needs: printing, saving and — if an address has been given —
  // sending. See `screens/CertificateView.tsx`.
  if (open && open.kind === 'certificate') {
    return <CertificateView gift={open} onBack={() => setOpen(null)} />;
  }

  // A gift to give is the one thing here that is not the learner's to keep,
  // so it opens on the screen for handing it over rather than the one for
  // looking at it. See `screens/GiveView.tsx`.
  if (open && open.kind === 'to-give') {
    return <GiveView gift={open} words={taughtBy(open)} onBack={() => setOpen(null)} />;
  }

  if (open) {
    const taught = taughtBy(open);
    return (
      <Screen>
        <button
          type="button"
          onClick={() => setOpen(null)}
          className="mb-4 min-h-11 text-start text-sm text-muted"
        >
          ← {copy(language).back}
        </button>
        {/* He hands it over: it was given, and it was not bought. */}
        <Hudhud act="idle" prop={PROPS.gift} size={88} className="mx-auto mb-3" />
        <GiftFace gift={open} words={taught} language={language} />
        <p className="mt-4 text-center font-display text-lg">{giftName(open.kind, language)}</p>
        <div className="mt-6">
          <ShareGift gift={open} words={taught} language={language} />
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl">{bn ? 'উপহার সংগ্রহ' : 'Gift Vault'}</h1>
      <p className="mt-1 text-xs text-muted">
        {bn
          ? 'যা শেখা হয়েছে তার জন্য দেওয়া — কিছুই কেনা যায় না।'
          : 'Given for what you have learned. Nothing here can be bought.'}
      </p>

      <section className="mt-7" data-testid="passport">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-base">{bn ? 'যাত্রা পাসপোর্ট' : 'Journey Passport'}</h2>
          <p className="text-xs text-muted">
            {`${digits(stamped, language)} / ${digits(stamps.length, language)}`}
          </p>
        </div>

        <ul className="mt-4 grid grid-cols-3 gap-3">
          {stamps.map(({ region, gift }) => (
            <li key={region.key}>
              <button
                type="button"
                disabled={!gift}
                onClick={() => gift && show(gift)}
                data-testid={`stamp-${region.key}`}
                className={`flex min-h-[7rem] w-full flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3 text-center ${
                  gift
                    ? 'border border-gold/40 bg-gold-soft/40'
                    : 'border border-dashed border-line'
                }`}
              >
                <Khatam
                  size={34}
                  fill={gift ? 'foil' : 'none'}
                  stroke={gift ? undefined : 'var(--c-line)'}
                  strokeWidth={5}
                />
                <span
                  className={`text-[10px] leading-tight ${gift ? 'text-ink' : 'text-muted/70'}`}
                >
                  {region.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-9">
        <h2 className="font-display text-base">{bn ? 'উপহারগুলো' : 'Your gifts'}</h2>

        {kept.length === 0 ? (
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {bn
              ? 'এখনও কিছু নেই। পথের একটি জায়গা শেষ করলে প্রথম উপহারটি এখানে আসবে।'
              : 'Nothing here yet. Finish a place on the path and the first one arrives.'}
          </p>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-3">
            {kept.map((gift) => (
              <li key={gift.id}>
                <button
                  type="button"
                  onClick={() => show(gift)}
                  data-testid={`gift-${gift.id}`}
                  className="relative block w-full text-start"
                >
                  <GiftFace gift={gift} words={taughtBy(gift)} language={language} />
                  <span className="mt-2 block text-[11px] text-muted">
                    {giftName(gift.kind, language)}
                    {gift.givenAt ? (bn ? ' · দেওয়া হয়েছে' : ' · given') : ''}
                  </span>
                  {!gift.seen && (
                    <span
                      aria-label={bn ? 'নতুন' : 'New'}
                      className="absolute end-2 top-2 h-2.5 w-2.5 rounded-full bg-gold"
                    />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Screen>
  );
}
