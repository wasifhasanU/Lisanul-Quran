import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { useMemo, useState } from 'react';
import type { PublishedChapter } from '@lisanul/shared';
import { copy, digits } from '../copy.ts';
import { planJourney } from '../domain/journey.ts';
import { journeyFinished, shelveChapters } from '../domain/storyline.ts';
import { useApp } from '../store/app.tsx';
import { Chapter } from '../ui/Chapter.tsx';
import { Screen } from '../ui/Screen.tsx';

/**
 * Hudhud's journey, as a shelf (spec 3.2).
 *
 * The whole app is his journey and the learner travels it with him; this is
 * where the story so far can be read again. A chapter still sealed is shown
 * as a sealed thing with its title kept back, because a title gives a scene
 * away — and the ending is kept back by the whole path rather than one place.
 *
 * Not a word of the story is written here. It is written in the portal,
 * reviewed and published; until then the shelf is empty and says so, which is
 * correct and not an error (CLAUDE.md rule 1).
 */
export function Storyline({ onBack }: { onBack: () => void }) {
  const { chapters, regions, words, progress, stats, settings } = useApp();
  const language = settings.language;
  const bn = language === 'bn';
  const [open, setOpen] = useState<PublishedChapter | null>(null);

  const journey = useMemo(
    () => planJourney(words, stats.lessonsCompleted, language, new Set(progress.keys()), regions),
    [words, stats.lessonsCompleted, language, progress, regions],
  );

  const shelf = useMemo(
    () => shelveChapters(chapters, journey, language),
    [chapters, journey, language],
  );
  const placeName = (key: string | null) =>
    journey.find((region) => region.key === key)?.name ?? key ?? '';
  const opened = shelf.filter((one) => one.open).length;

  if (open) {
    return (
      <Screen>
        <button
          type="button"
          onClick={() => setOpen(null)}
          className="mb-4 min-h-11 text-start text-sm text-muted"
        >
          ← {copy(language).back}
        </button>
        <Chapter chapter={open} language={language} />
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

      <h1 className="font-display text-xl">{bn ? 'হুদহুদের যাত্রা' : 'Hudhud’s journey'}</h1>
      <p className="mt-1 text-xs text-muted">
        {bn
          ? 'পথের প্রতিটি জায়গা শেষ করলে তাঁর গল্পের পরের অংশ খোলে।'
          : 'Finishing a place on the path opens the next part of his story.'}
      </p>

      {shelf.length === 0 ? (
        <div className="mt-10 text-center" data-testid="storyline-empty">
          <Hudhud act="think" size={92} className="mx-auto" />
          <p className="mt-5 text-sm leading-relaxed text-muted">
            {bn
              ? 'গল্পটি এখনও লেখা হচ্ছে। লেখা হলে অধ্যায়গুলো এখানে আসবে।'
              : 'The story is still being written. Its chapters appear here as they are published.'}
          </p>
        </div>
      ) : (
        <>
          <ul className="mt-6 space-y-3" data-testid="chapter-shelf">
            {shelf.map(({ chapter, title, region, open: unsealed, ending }) => (
              <li key={chapter.id}>
                <button
                  type="button"
                  disabled={!unsealed}
                  onClick={() => setOpen(chapter)}
                  data-testid={`chapter-${chapter.slug}`}
                  className={`card flex w-full items-start gap-4 px-5 py-4 text-start ${
                    unsealed ? '' : 'opacity-60'
                  }`}
                >
                  <span className="mt-0.5 w-7 shrink-0 text-center font-display text-sm text-gold">
                    {digits(chapter.number, language)}
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">
                      {unsealed
                        ? title || (bn ? 'এখনও লেখা হয়নি' : 'Not written yet')
                        : ending
                          ? bn
                            ? 'সমাপ্তি'
                            : 'The ending'
                          : bn
                            ? 'এখনও বন্ধ'
                            : 'Still sealed'}
                    </span>
                    <span className="mt-1 block text-[11px] text-muted">
                      {unsealed
                        ? ''
                        : ending
                          ? bn
                            ? 'পুরো যাত্রা শেষ হলে'
                            : 'When the whole journey is walked'
                          : bn
                            ? `${placeName(region)} শেষ করলে`
                            : `On finishing ${placeName(region)}`}
                    </span>
                  </span>
                  <span aria-hidden="true" className="pt-0.5 text-muted">
                    {unsealed ? '→' : '🔒'}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <p className="mt-6 text-center text-[11px] text-muted">
            {`${digits(opened, language)} / ${digits(shelf.length, language)}`}
            {journeyFinished(journey) ? (bn ? ' · যাত্রা সম্পূর্ণ' : ' · journey complete') : ''}
          </p>
        </>
      )}
    </Screen>
  );
}
