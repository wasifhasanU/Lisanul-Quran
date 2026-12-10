import { Hudhud } from '../ui/hudhud/Hudhud.tsx';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { copy } from '../copy.ts';
import { meaningIn, type LearnerWord } from '../data/types.ts';
import { useApp } from '../store/app.tsx';
import { Screen } from '../ui/Screen.tsx';
import { StrengthBar } from '../ui/StrengthBar.tsx';
import { WordCard } from '../ui/WordCard.tsx';

/** Every word the learner has met, searchable. */
export function WordBank() {
  const { words, surahs, progress, settings } = useApp();
  const language = settings.language;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<LearnerWord | null>(null);

  const learned = useMemo(
    () => words.filter((word) => progress.has(word.id)).sort((a, b) => a.sort_order - b.sort_order),
    [words, progress],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return learned;
    return learned.filter((word) => {
      const meaning = meaningIn(word, language)?.toLowerCase() ?? '';
      return (
        word.arabic.includes(needle) ||
        meaning.includes(needle) ||
        (word.translit_en ?? '').toLowerCase().includes(needle) ||
        (word.root ?? '').includes(needle)
      );
    });
  }, [learned, query, language]);

  return (
    <Screen>
      <h1 className="mb-4 text-xl font-bold">{language === 'bn' ? 'শব্দভাণ্ডার' : 'Word bank'}</h1>

      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={language === 'bn' ? 'খুঁজুন…' : 'Search…'}
        aria-label={language === 'bn' ? 'শব্দ খুঁজুন' : 'Search words'}
        className="card mb-5 w-full px-4 py-3 text-base outline-none focus:ring-2 focus:ring-green"
      />

      {learned.length === 0 && (
        <div className="mt-10 text-center">
          <Hudhud act="idle" size={96} className="mx-auto mb-3" />
          <p className="font-display text-base">{copy(language).emptyBankTitle}</p>
          <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{copy(language).emptyBankBody}</p>
        </div>
      )}

      <ul className="space-y-2">
        {filtered.map((word) => {
          const entry = progress.get(word.id);
          return (
            <li key={word.id}>
              <motion.button
                whileTap={{ scale: 0.99 }}
                onClick={() => setOpen(word)}
                className="card flex w-full items-center justify-between gap-3 px-4 py-3 text-start"
              >
                <span className="min-w-0">
                  <span lang="ar" dir="rtl" className="block font-quran text-2xl leading-[1.8]">
                    {word.arabic}
                  </span>
                  <span lang={language} className="block truncate text-xs text-muted">
                    {meaningIn(word, language) ??
                      (language === 'bn' ? 'অর্থ যোগ করা হয়নি' : 'No meaning yet')}
                  </span>
                </span>
                {entry && (
                  <span className="shrink-0">
                    <StrengthBar
                      strength={entry.srs.strength}
                      needsPractice={entry.srs.needsPractice}
                    />
                    {entry.srs.needsPractice && (
                      <span className="mt-1 block text-end text-[10px] text-gold">
                        {language === 'bn' ? 'অনুশীলন দরকার' : 'needs practice'}
                      </span>
                    )}
                  </span>
                )}
              </motion.button>
            </li>
          );
        })}
      </ul>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(null)}
            className="fixed inset-0 z-30 grid place-items-center bg-black/40 p-4"
          >
            <motion.div
              initial={{ y: 24, scale: 0.97 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 24, scale: 0.97 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-sm"
            >
              <WordCard
                surahs={surahs}
                word={open}
                language={language}
                showTransliteration={settings.showTransliteration}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  );
}
