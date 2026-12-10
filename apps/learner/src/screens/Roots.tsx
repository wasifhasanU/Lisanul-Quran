import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { useMemo } from 'react';
import { copy, digits } from '../copy.ts';
import { meaningIn } from '../data/types.ts';
import { rootBook, wordsInFamilies, type RootFamily } from '../domain/roots.ts';
import { useApp } from '../store/app.tsx';
import { Screen } from '../ui/Screen.tsx';
import type { Language } from '../data/types.ts';

/**
 * The root collection book (spec 3.8).
 *
 * Arabic grows its words out of three letters, and the third learner end goal
 * is to see that happening — to meet a new word in a surah and know it from
 * its family. So the book is the families, not the words: a page opens when
 * the first of a family is met and fills in as the rest are.
 *
 * What is not met yet is an empty slot, never a preview: the course decides
 * when a word is taught, and this screen does not jump ahead of it.
 */
export function Roots({ onBack }: { onBack: () => void }) {
  const { words, progress, settings } = useApp();
  const language = settings.language;
  const bn = language === 'bn';

  const book = useMemo(() => rootBook(words, new Set(progress.keys())), [words, progress]);

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 min-h-11 text-start text-sm text-muted"
      >
        ← {copy(language).back}
      </button>

      <h1 className="font-display text-xl">{bn ? 'শব্দমূলের বই' : 'Root book'}</h1>
      <p className="mt-1 text-xs text-muted">
        {bn
          ? 'একই তিন অক্ষর থেকে জন্মানো শব্দগুলো এক পাতায়।'
          : 'Words grown from the same three letters, kept on one page.'}
      </p>

      {book.met.length === 0 ? (
        <div className="mt-10 text-center" data-testid="roots-empty">
          <Hudhud act="think" size={92} className="mx-auto" />
          <p className="mt-5 text-sm leading-relaxed text-muted">
            {bn
              ? 'বইটি এখনও ফাঁকা। প্রথম শব্দ শেখা হলেই তার পরিবারের পাতাটি খুলে যাবে।'
              : 'The book is empty for now. Learning your first word opens its family’s page.'}
          </p>
        </div>
      ) : (
        <>
          <p className="mt-5 text-xs text-muted" data-testid="roots-count">
            {bn
              ? `${digits(book.met.length, language)}টি পাতা খোলা · ${digits(wordsInFamilies(book.met), language)}টি শব্দ`
              : `${digits(book.met.length, language)} ${book.met.length === 1 ? 'page' : 'pages'} open · ${digits(wordsInFamilies(book.met), language)} ${wordsInFamilies(book.met) === 1 ? 'word' : 'words'}`}
          </p>

          <ul className="mt-4 space-y-3">
            {book.met.map((family) => (
              <li key={family.root}>
                <Page family={family} language={language} />
              </li>
            ))}
          </ul>
        </>
      )}

      {book.waiting > 0 && (
        <p className="mt-6 text-[11px] leading-relaxed text-muted" data-testid="roots-waiting">
          {bn
            ? `আরও ${digits(book.waiting, language)}টি পরিবার পথের সামনে অপেক্ষা করছে।`
            : `${digits(book.waiting, language)} more ${book.waiting === 1 ? 'family is' : 'families are'} waiting further along the path.`}
        </p>
      )}

      {book.rootless > 0 && (
        <p className="mt-2 text-[11px] leading-relaxed text-muted" data-testid="roots-rootless">
          {bn
            ? `${digits(book.rootless, language)}টি শেখা শব্দের মূল এখনও কোনো সূত্রে পাওয়া যায়নি, তাই সেগুলো কোনো পাতায় নেই।`
            : `${digits(book.rootless, language)} ${book.rootless === 1 ? 'word has' : 'words have'} no root recorded by any source yet, so ${book.rootless === 1 ? 'it is' : 'they are'} on no page.`}
        </p>
      )}
    </Screen>
  );
}

/** One page of the book: the three letters, and what has filled in under them. */
function Page({ family, language }: { family: RootFamily; language: Language }) {
  const bn = language === 'bn';

  return (
    <section className="card px-4 py-4" data-testid={`root-${family.root}`}>
      <header className="flex items-baseline justify-between gap-3">
        <h2 lang="ar" dir="rtl" className="font-quran text-2xl leading-[1.7] text-gold">
          {family.root}
        </h2>
        <p className="text-[11px] text-muted">
          {bn
            ? `${digits(family.learned, language)} / ${digits(family.words.length, language)}`
            : `${digits(family.learned, language)} of ${digits(family.words.length, language)}`}
        </p>
      </header>

      <ul className="mt-3 space-y-2">
        {family.words.map(({ word, met }) =>
          met ? (
            <li key={word.id} className="flex items-baseline justify-between gap-3">
              <span lang="ar" dir="rtl" className="font-quran text-xl leading-[1.8]">
                {word.arabic}
              </span>
              <span lang={language} className="min-w-0 flex-1 truncate text-end text-xs text-muted">
                {meaningIn(word, language) ?? ''}
              </span>
            </li>
          ) : (
            <li
              key={word.id}
              data-testid="root-slot"
              aria-label={bn ? 'এখনও শেখা হয়নি' : 'Not learned yet'}
              className="h-7 rounded-lg border border-dashed border-line"
            />
          ),
        )}
      </ul>
    </section>
  );
}
