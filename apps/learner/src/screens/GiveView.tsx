import { useState } from 'react';
import { APP_NAME, copy } from '../copy.ts';
import { citeAyah } from '../domain/citation.ts';
import { litTokens, type Gift } from '../domain/gifts.ts';
import {
  cleanDedication,
  dedicationLine,
  givingFilename,
  givingText,
  DEDICATION_LIMIT,
} from '../domain/giving.ts';
import { renderCard } from '../share/card.ts';
import { shareCard } from '../share/share.ts';
import { useApp } from '../store/app.tsx';
import { AyahCard } from '../ui/AyahCard.tsx';
import { Screen } from '../ui/Screen.tsx';
import type { LearnerWord } from '../data/types.ts';

/**
 * Giving a gift away (spec 3.3).
 *
 * The one gift in the vault that is not the learner's to keep. They write
 * somebody's name on it — or do not — and hand it over through the device's
 * own share sheet, with an invitation to come and learn as well.
 *
 * Nothing is unlocked by doing it and nothing is lost by never doing it. The
 * name typed here is written onto the card and is never stored: all the
 * device remembers afterwards is that the gift went (see `domain/giving.ts`).
 */
export function GiveView({
  gift,
  words,
  onBack,
}: {
  gift: Gift;
  /** The words it was given for, so the card lights the right ones. */
  words: readonly LearnerWord[];
  onBack: () => void;
}) {
  const { surahs, settings, markGiftGiven, gifts } = useApp();
  const language = settings.language;
  const bn = language === 'bn';

  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);

  const given = gifts.find((one) => one.id === gift.id)?.givenAt ?? null;
  const citation = gift.ayah
    ? citeAyah(surahs.get(gift.ayah.surah), gift.ayah.surah, gift.ayah.ayah, language)
    : undefined;
  // The address of the app as this device knows it, so the invitation points
  // somewhere real rather than at a link written into the source.
  const home = typeof window === 'undefined' ? undefined : window.location.origin;

  const give = async () => {
    setBusy(true);
    setSaid(null);
    try {
      const image = await renderCard({
        shape: 'square',
        ayah: gift.ayah && citation ? { ...litTokens(gift.ayah, words), citation } : undefined,
        title: dedicationLine(name, language),
        note: gift.because[bn ? 'bn' : 'en'],
        mark: APP_NAME[language],
      });

      const outcome = await shareCard(
        image,
        givingText({ gift, dedication: name, language, citation, home }),
        givingFilename(gift),
      );

      if (outcome === 'cancelled') return;
      if (outcome === 'unavailable') {
        setSaid(bn ? 'এই ডিভাইসে সম্ভব নয়।' : 'This device cannot do that.');
        return;
      }

      // Shared, or saved to the device to be sent by hand: either way it has
      // left, and the vault stops asking.
      await markGiftGiven(gift.id);
      setSaid(
        outcome === 'saved'
          ? bn
            ? 'ছবিটি সংরক্ষিত হয়েছে — এখন যাকে খুশি পাঠিয়ে দিন।'
            : 'Saved to your device — now send it to whoever you like.'
          : bn
            ? 'দিয়ে দেওয়া হয়েছে।'
            : 'Given.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl">{bn ? 'কাউকে দিন' : 'Give it to someone'}</h1>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        {bn
          ? 'এটি আপনার রাখার জন্য নয় — কাউকে দেওয়ার জন্য। নাম লিখলে কার্ডে সেটি লেখা হবে, আর কোথাও নয়।'
          : 'This one is not yours to keep. Write a name and it goes on the card, and nowhere else.'}
      </p>

      <div className="mt-6">
        {gift.ayah && (
          <AyahCard
            ayah={gift.ayah}
            words={words}
            language={language}
            dedication={dedicationLine(name, language)}
          />
        )}
      </div>

      <label className="card mt-5 block px-4 py-3">
        <span className="text-xs text-muted">{bn ? 'কার জন্য' : 'Who is it for'}</span>
        <input
          value={name}
          maxLength={DEDICATION_LIMIT}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => setName(cleanDedication(name))}
          placeholder={bn ? 'যেমন: আম্মা' : 'Amma, say'}
          data-testid="dedication"
          className="mt-1 w-full bg-transparent text-base outline-none"
        />
      </label>

      <button
        type="button"
        onClick={() => void give()}
        disabled={busy}
        data-testid="give-gift"
        className="foil mx-auto mt-6 block w-full rounded-2xl px-5 py-3.5 font-display text-base text-[color:var(--night-bg)] disabled:opacity-60"
      >
        {busy ? (bn ? 'পাঠানো হচ্ছে…' : 'Giving…') : bn ? 'দিয়ে দিন' : 'Give it'}
      </button>

      {said && (
        <p className="mt-3 text-center text-xs text-muted" data-testid="give-said">
          {said}
        </p>
      )}

      {given && !said && (
        <p className="mt-3 text-center text-xs text-muted" data-testid="already-given">
          {bn
            ? 'এটি একবার দেওয়া হয়েছে। চাইলে আবার দিতে পারেন।'
            : 'You have given this once already. You can give it again if you like.'}
        </p>
      )}

      <p className="mt-6 text-[11px] leading-relaxed text-muted">
        {bn
          ? 'না দিলেও কিছুই হারাবেন না — এখানে কোনো কিছু শেয়ার করে খুলতে হয় না।'
          : 'Giving it unlocks nothing, and keeping it costs you nothing either.'}
      </p>
    </Screen>
  );
}
