import { useState } from 'react';
import type { Hero } from '@lisanul/shared';
import { copy, digits } from '../copy.ts';
import { useApp } from '../store/app.tsx';
import { heroBecause, heroBody, heroEra, heroName } from '../ui/heroText.ts';
import { Mascot } from '../ui/Mascot.tsx';
import { Screen } from '../ui/Screen.tsx';

/**
 * The Heroes collection (spec 3.6).
 *
 * Only the people a learner has actually been told about: this is a record of
 * their own moments, not a catalogue to be completed. Nobody is shown locked,
 * because there is nothing here to chase — being told about someone is not a
 * reward to be farmed.
 *
 * Everything written about each person comes from the portal, published
 * (CLAUDE.md rule 1).
 */
export function Heroes({ onBack }: { onBack: () => void }) {
  const { heroes, metHeroes, settings, seeHero } = useApp();
  const language = settings.language;
  const bn = language === 'bn';
  const [open, setOpen] = useState<Hero | null>(null);

  // Met, newest first, and only those still published: a hero withdrawn for
  // review leaves the collection until it comes back.
  const met = [...metHeroes]
    .sort((a, b) => b.metAt.localeCompare(a.metAt))
    .map((one) => ({ met: one, hero: heroes.find((hero) => hero.slug === one.slug) }))
    .filter((pair): pair is { met: (typeof metHeroes)[number]; hero: Hero } => Boolean(pair.hero));

  const show = (hero: Hero) => {
    setOpen(hero);
    void seeHero(hero.slug);
  };

  if (open) return <HeroStory hero={open} language={language} onBack={() => setOpen(null)} />;

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl">{bn ? 'যাঁদের কথা মনে পড়েছে' : 'Heroes'}</h1>
      <p className="mt-1 text-xs text-muted">
        {bn
          ? 'হুদহুদ যাঁদের কথা আপনাকে দেখে বলেছে।'
          : 'The people Hudhud has said you remind him of.'}
      </p>

      {met.length === 0 ? (
        <div className="mt-10 text-center" data-testid="heroes-empty">
          <Mascot pose="think" size={92} className="mx-auto" />
          <p className="mt-5 text-sm leading-relaxed text-muted">
            {bn
              ? 'এখনও কেউ নেই। মাঝেমধ্যে, বিরল কোনো মুহূর্তে হুদহুদ কারও কথা বলবেন — আর তিনি এখানে থেকে যাবেন।'
              : 'Nobody here yet. Now and then, rarely, Hudhud will mention someone — and they stay here.'}
          </p>
        </div>
      ) : (
        <ul className="mt-6 space-y-3" data-testid="hero-collection">
          {met.map(({ hero, met: when }) => (
            <li key={hero.slug}>
              <button
                type="button"
                onClick={() => show(hero)}
                data-testid={`hero-${hero.slug}`}
                className="card relative flex w-full items-start gap-4 px-5 py-4 text-start"
              >
                <span className="flex-1">
                  <span className="block text-sm font-semibold">{heroName(hero, language)}</span>
                  {heroEra(hero, language) && (
                    <span className="mt-0.5 block text-[11px] text-muted">
                      {heroEra(hero, language)}
                    </span>
                  )}
                  <span className="mt-2 block text-[11px] leading-relaxed text-muted">
                    {heroBecause(hero, language)}
                  </span>
                </span>
                {!when.seen && (
                  <span
                    aria-label={bn ? 'নতুন' : 'New'}
                    className="absolute end-3 top-3 h-2.5 w-2.5 rounded-full bg-gold"
                  />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {met.length > 0 && (
        <p className="mt-6 text-center text-[11px] text-muted">
          {bn
            ? `${digits(met.length, language)} জন`
            : `${digits(met.length, language)} ${met.length === 1 ? 'person' : 'people'}`}
        </p>
      )}
    </Screen>
  );
}

/** One person's story, as the expert wrote it. */
export function HeroStory({
  hero,
  language,
  onBack,
}: {
  hero: Hero;
  language: 'bn' | 'en';
  onBack: () => void;
}) {
  const bn = language === 'bn';
  const body = heroBody(hero, language);
  const parts = body
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl">{heroName(hero, language)}</h1>
      {heroEra(hero, language) && (
        <p className="mt-1 text-xs text-muted">{heroEra(hero, language)}</p>
      )}

      <p className="mt-5 text-sm leading-relaxed text-gold">{heroBecause(hero, language)}</p>

      {parts.length === 0 ? (
        <p className="mt-6 text-sm leading-relaxed text-muted" data-testid="hero-unwritten">
          {bn
            ? 'তাঁর গল্পটি এখনও বাংলায় লেখা হয়নি।'
            : 'Their story has not been written in English yet.'}
        </p>
      ) : (
        <div className="mt-6 space-y-4" data-testid="hero-body">
          {parts.map((part, index) => (
            <p key={index} className="text-[0.95rem] leading-[1.9]">
              {part}
            </p>
          ))}
        </div>
      )}
    </Screen>
  );
}
