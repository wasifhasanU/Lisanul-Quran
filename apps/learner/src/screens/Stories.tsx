import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { PROPS } from '../ui/hudhud/props.tsx';
import { useMemo, useState } from 'react';
import type { PublishedStory } from '@lisanul/shared';
import { copy, digits } from '../copy.ts';
import { paragraphs, shelve, unwritten } from '../domain/library.ts';
import { planJourney } from '../domain/journey.ts';
import { useApp } from '../store/app.tsx';
import { AyahLine, LitNote } from '../ui/AyahLine.tsx';
import { Screen } from '../ui/Screen.tsx';

/**
 * The Stories Library (spec 3.4).
 *
 * Short stories from the Quran, the seerah and Islamic history, written by the
 * experts in the portal and published there — not one word of them is written
 * here (CLAUDE.md rule 1). Until something is published the shelf is empty and
 * says so, which is the correct state rather than an error.
 *
 * A story belongs to a place on the path. One further along is still shown —
 * seeing there is something waiting at Mount Tur is the pull — but it cannot
 * be read until the learner gets there.
 */
export function Stories({ onBack }: { onBack: () => void }) {
  const { stories, regions, words, progress, stats, settings } = useApp();
  const language = settings.language;
  const bn = language === 'bn';
  const [open, setOpen] = useState<PublishedStory | null>(null);

  const journey = useMemo(
    () => planJourney(words, stats.lessonsCompleted, language, new Set(progress.keys()), regions),
    [words, stats.lessonsCompleted, language, progress, regions],
  );

  const shelf = useMemo(() => shelve(stories, journey, language), [stories, journey, language]);
  const placeName = (key: string | null) =>
    journey.find((region) => region.key === key)?.name ?? key ?? '';

  if (open) {
    return <Reader story={open} language={language} onBack={() => setOpen(null)} />;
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

      <Hudhud act="idle" prop={PROPS.book} size={88} className="mx-auto mb-2" />

      <h1 className="font-display text-xl">{bn ? 'গল্পের তাক' : 'Stories'}</h1>
      <p className="mt-1 text-xs text-muted">
        {bn
          ? 'ছোট গল্প — পথের প্রতিটি জায়গা একটি করে খুলে দেয়।'
          : 'Short stories. Each place on the path opens one.'}
      </p>

      {shelf.length === 0 ? (
        <p className="mt-8 text-sm leading-relaxed text-muted" data-testid="stories-empty">
          {bn
            ? 'এখনও কোনো গল্প প্রকাশিত হয়নি। আলেমরা লিখে প্রকাশ করলে সেগুলো এখানে আসবে।'
            : 'No stories published yet. They appear here as the experts write and publish them.'}
        </p>
      ) : (
        <ul className="mt-6 space-y-3" data-testid="story-shelf">
          {shelf.map(({ story, title, blurb, region, unlocked }) => (
            <li key={story.id}>
              <button
                type="button"
                disabled={!unlocked}
                onClick={() => setOpen(story)}
                data-testid={`story-${story.slug}`}
                className={`card flex w-full items-start gap-4 px-5 py-4 text-start ${
                  unlocked ? '' : 'opacity-60'
                }`}
              >
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{title}</span>
                  {blurb && <span className="mt-1 block text-[11px] text-muted">{blurb}</span>}
                  <span className="mt-2 block text-[11px] text-muted">
                    {unlocked
                      ? story.minutes
                        ? bn
                          ? `${digits(story.minutes, language)} মিনিট`
                          : `${digits(story.minutes, language)} min`
                        : ''
                      : bn
                        ? `${placeName(region)}-এ পৌঁছালে খুলবে`
                        : `Opens at ${placeName(region)}`}
                  </span>
                </span>
                <span aria-hidden="true" className="pt-0.5 text-muted">
                  {unlocked ? '→' : '🔒'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}

/** One story, read. The ayahs it quotes carry the learner's own words in gold. */
function Reader({
  story,
  language,
  onBack,
}: {
  story: PublishedStory;
  language: 'bn' | 'en';
  onBack: () => void;
}) {
  const { words, progress } = useApp();
  const bn = language === 'bn';
  const learned = useMemo(() => words.filter((word) => progress.has(word.id)), [words, progress]);
  const parts = paragraphs(story, language);
  const ayahs = [...story.story_ayahs].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl leading-snug">
        {(bn ? story.title_bn : story.title_en).trim()}
      </h1>

      {unwritten(story, language) ? (
        <p className="mt-6 text-sm leading-relaxed text-muted" data-testid="story-unwritten">
          {bn
            ? 'এই গল্পটি এখনও বাংলায় লেখা হয়নি।'
            : 'This story has not been written in English yet.'}
        </p>
      ) : (
        <div className="mt-6 space-y-4" data-testid="story-body">
          {parts.map((part, index) => (
            <p key={index} className="text-[0.95rem] leading-[1.9]">
              {part}
            </p>
          ))}
        </div>
      )}

      {ayahs.length > 0 && (
        <section className="mt-9 space-y-4">
          <LitNote language={language} />
          {ayahs.map((ayah) => (
            <AyahLine
              key={ayah.id}
              ayah={{ surah: ayah.surah, ayah: ayah.ayah, text: ayah.arabic_text }}
              words={learned}
              language={language}
              translation={bn ? ayah.translation_bn : ayah.translation_en}
            />
          ))}
        </section>
      )}
    </Screen>
  );
}
