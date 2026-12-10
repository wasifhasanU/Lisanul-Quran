import { Hudhud } from './hudhud/Hudhud.tsx';
import { PROPS } from './hudhud/props.tsx';
import type { PublishedChapter } from '@lisanul/shared';
import { digits } from '../copy.ts';
import { scene, unwrittenScene } from '../domain/storyline.ts';
import type { Language } from '../data/types.ts';

/**
 * One chapter of Hudhud's journey, read.
 *
 * The same component wherever a scene is shown: on the shelf, and at the
 * moment finishing a place opens it. Every word of it is an expert's, and a
 * chapter written in only one language so far says so rather than showing an
 * empty page (CLAUDE.md rule 1).
 */
export function Chapter({
  chapter,
  language,
  tone = 'paper',
}: {
  chapter: PublishedChapter;
  language: Language;
  /** On the night sky at the end of a journey, or on paper on the shelf. */
  tone?: 'paper' | 'night';
}) {
  const bn = language === 'bn';
  const night = tone === 'night';
  const parts = scene(chapter, language);
  const title = (bn ? chapter.title_bn : chapter.title_en).trim();

  return (
    <article data-testid="chapter" className={night ? 'text-center' : ''}>
      <p className={`eyebrow text-[10px] ${night ? 'text-[color:var(--gold)]' : 'text-muted'}`}>
        {chapter.is_ending
          ? bn
            ? 'সমাপ্তি'
            : 'The ending'
          : bn
            ? `অধ্যায় ${digits(chapter.number, language)}`
            : `Chapter ${digits(chapter.number, language)}`}
      </p>

      <h1
        className={`mt-2 font-display text-xl leading-snug ${
          night ? 'text-[color:var(--gold)]' : ''
        }`}
      >
        {title || (bn ? 'এখনও লেখা হয়নি' : 'Not written yet')}
      </h1>

      {/* He brought the chapter, as he brought the letter to Sheba. */}
      {night && <Hudhud act="idle" prop={PROPS.letter} size={92} className="mx-auto mt-5" />}

      {unwrittenScene(chapter, language) ? (
        <p
          className={`mt-6 text-sm leading-relaxed ${
            night ? 'text-[color:var(--night-muted)]' : 'text-muted'
          }`}
          data-testid="chapter-unwritten"
        >
          {bn
            ? 'এই অধ্যায়টি এখনও বাংলায় লেখা হয়নি।'
            : 'This chapter has not been written in English yet.'}
        </p>
      ) : (
        <div
          className={`mt-6 space-y-4 ${night ? 'text-[color:var(--paper-bg)]' : ''}`}
          data-testid="chapter-scene"
        >
          {parts.map((part, index) => (
            <p key={index} className="text-[0.95rem] leading-[1.9]">
              {part}
            </p>
          ))}
        </div>
      )}
    </article>
  );
}
