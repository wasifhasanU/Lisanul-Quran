import type { Locale } from '@lisanul/shared';
import type { PortalWord } from '../data/words.ts';

/**
 * The learner's card, as it will look.
 *
 * An expert editing a meaning should see what a learner will see, in the same
 * Quran font and the same order, rather than a form full of column names. It
 * is deliberately a plain copy of the learner card's layout: Arabic, how it
 * sounds, what it means, then the example.
 */
export function CardPreview({
  word,
  language,
  draft,
}: {
  word: PortalWord;
  language: Locale;
  /** The unsaved values being typed, shown instead of what is stored. */
  draft?: Partial<PortalWord>;
}) {
  const value = { ...word, ...draft };
  const meaning = language === 'bn' ? value.meaning_bn : value.meaning_en;
  const translit = (language === 'bn' ? value.translit_bn : value.translit_en) ?? value.translit_en;
  const example = word.word_examples[0];
  const highlight = example?.word_position ? example.word_position - 1 : -1;

  return (
    <article className="rounded-2xl border border-ink/10 bg-white p-6 text-center shadow-sm">
      <p lang="ar" dir="rtl" className="font-quran text-4xl leading-[1.9]">
        {value.arabic}
      </p>

      {translit && <p className="mt-2 text-sm italic text-ink/50">{translit}</p>}

      {meaning ? (
        <p lang={language} className="mt-3 text-lg font-semibold">
          {meaning}
        </p>
      ) : (
        <p className="mt-3 text-sm italic text-ink/40">
          {language === 'bn' ? 'অর্থ এখনও যোগ করা হয়নি' : 'Meaning not added yet'}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-ink/60">
        <span className="rounded-full bg-ink/5 px-2.5 py-1">{value.word_type}</span>
        {value.root && (
          <span className="rounded-full bg-ink/5 px-2.5 py-1">
            {language === 'bn' ? 'মূল' : 'Root'}{' '}
            <span lang="ar" dir="rtl" className="font-quran text-sm">
              {value.root}
            </span>
          </span>
        )}
        {value.quran_count !== null && (
          <span className="rounded-full bg-ink/5 px-2.5 py-1">
            {value.quran_count}× {language === 'bn' ? 'কুরআনে' : 'in the Quran'}
          </span>
        )}
      </div>

      {example && (
        <div className="mt-5 border-t border-ink/10 pt-4">
          <p lang="ar" dir="rtl" className="font-quran text-2xl leading-[2.1]">
            {example.arabic_text
              .split(/\s+/)
              .filter(Boolean)
              .map((token, index) => (
                <span
                  key={`${token}-${index}`}
                  className={index === highlight ? 'rounded bg-brand/15 px-1 font-bold' : ''}
                >
                  {token}{' '}
                </span>
              ))}
          </p>
          {(language === 'bn' ? example.translation_bn : example.translation_en) && (
            <p lang={language} className="mt-2 text-sm text-ink/70">
              {language === 'bn' ? example.translation_bn : example.translation_en}
            </p>
          )}
          <p className="mt-1 text-[11px] text-ink/40">
            {example.surah}:{example.ayah}
          </p>
        </div>
      )}
    </article>
  );
}
