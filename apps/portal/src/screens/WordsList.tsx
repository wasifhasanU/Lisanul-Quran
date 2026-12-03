import { useMemo, useState } from 'react';
import { SUBJECTS, WORD_STATUSES } from '@lisanul/shared';
import { useSession } from '../session.tsx';
import {
  applyFilters,
  exampleShowsAnotherForm,
  isFlagged,
  NO_FILTERS,
  type WordFilters,
} from '../data/filters.ts';
import type { PortalWord } from '../data/words.ts';

/**
 * Every word an expert may see, with the ways they actually look for one.
 *
 * The whole list is loaded once and filtered here: a few hundred rows is
 * nothing for a browser, and it keeps the filters instant for someone working
 * through a queue all afternoon.
 */
export function WordsList({
  words,
  filters,
  onFilters,
  onOpen,
}: {
  words: PortalWord[];
  filters: WordFilters;
  onFilters: (filters: WordFilters) => void;
  onOpen: (word: PortalWord) => void;
}) {
  const { t, language } = useSession();
  const [limit, setLimit] = useState(100);

  const found = useMemo(() => applyFilters(words, filters), [words, filters]);

  const levels = useMemo(() => {
    const seen = new Map<number, string>();
    for (const word of words) {
      const level = word.units?.levels;
      if (level) seen.set(level.number, language === 'bn' ? level.name_bn : level.name_en);
    }
    return [...seen.entries()].sort((a, b) => a[0] - b[0]);
  }, [words, language]);

  const groups = useMemo(() => {
    const seen = new Map<string, string>();
    for (const word of words) {
      const unit = word.units;
      if (!unit) continue;
      if (filters.level !== 'any' && String(word.units?.levels?.number ?? '') !== filters.level)
        continue;
      seen.set(unit.title_en, language === 'bn' ? unit.title_bn : unit.title_en);
    }
    return [...seen.entries()];
  }, [words, language, filters.level]);

  const set = (patch: Partial<WordFilters>) => onFilters({ ...filters, ...patch });

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="flex-1 text-sm">
          <span className="text-ink/60">{t.search}</span>
          <input
            value={filters.search}
            onChange={(event) => set({ search: event.target.value })}
            placeholder={t.searchHint}
            className="mt-1 w-full rounded-lg border border-ink/15 px-3 py-2"
          />
        </label>
        <button
          type="button"
          onClick={() => onFilters(NO_FILTERS)}
          className="rounded-lg border border-ink/15 px-3 py-2 text-xs"
        >
          {t.clear}
        </button>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-4">
        <Choice
          label={t.level}
          value={filters.level}
          onChange={(level) => set({ level, group: 'any' })}
          options={[
            ['any', t.all],
            ...levels.map(([n, name]) => [String(n), name] as [string, string]),
          ]}
        />

        <Choice
          label={t.filters}
          value={filters.group}
          onChange={(group) => set({ group })}
          options={[
            ['any', t.all],
            ...groups.map(([key, name]) => [key, name] as [string, string]),
          ]}
        />

        <Choice
          label={t.subject}
          value={filters.subject}
          onChange={(subject) => set({ subject })}
          options={[
            ['any', t.all],
            ...SUBJECTS.map(
              (s) => [s.key, language === 'bn' ? s.name_bn : s.name_en] as [string, string],
            ),
          ]}
        />

        <Choice
          label={t.status}
          value={filters.status}
          onChange={(status) => set({ status })}
          options={[['any', t.all], ...WORD_STATUSES.map((s) => [s, s] as [string, string])]}
        />

        <Tri
          label={t.reviewed}
          value={filters.reviewed}
          onChange={(reviewed) => set({ reviewed })}
          t={t}
        />
        <Tri
          label={t.flagged}
          value={filters.flagged}
          onChange={(flagged) => set({ flagged })}
          t={t}
        />
        <Tri
          label={t.subjectConfirmed}
          value={filters.subjectConfirmed}
          onChange={(subjectConfirmed) => set({ subjectConfirmed })}
          t={t}
        />
        <Tri
          label={t.exampleAnotherForm}
          value={filters.exampleAnotherForm}
          onChange={(exampleAnotherForm) => set({ exampleAnotherForm })}
          t={t}
        />
        <Tri
          label={t.noTransliteration}
          value={filters.missingTransliteration}
          onChange={(missingTransliteration) => set({ missingTransliteration })}
          t={t}
        />
      </div>

      <p className="mb-2 text-xs text-ink/50" data-testid="result-count">
        {t.results(Math.min(found.length, limit), found.length)}
      </p>

      {found.length === 0 && (
        <p className="rounded-xl bg-white p-6 text-sm text-ink/60">{t.nothingFound}</p>
      )}

      <ul className="space-y-2">
        {found.slice(0, limit).map((word) => (
          <li key={word.id}>
            <button
              type="button"
              onClick={() => onOpen(word)}
              data-testid={`word-${word.id}`}
              className="flex w-full items-start gap-4 rounded-xl border border-ink/10 bg-white p-3 text-left hover:border-brand/40"
            >
              <span lang="ar" dir="rtl" className="font-quran text-2xl leading-tight">
                {word.arabic}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm">
                  {language === 'bn' ? word.meaning_bn : word.meaning_en}
                </span>
                <span className="mt-0.5 block text-[11px] text-ink/50">
                  {word.units?.levels
                    ? `${language === 'bn' ? word.units.levels.name_bn : word.units.levels.name_en} · `
                    : ''}
                  {word.units
                    ? language === 'bn'
                      ? word.units.title_bn
                      : word.units.title_en
                    : ''}
                  {word.subject ? ` · ${word.subject}` : ''}
                </span>
                {word.expert_note && (
                  <span className="mt-1 block text-[11px] text-amber-700">{word.expert_note}</span>
                )}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1 text-[10px]">
                <Badge on={word.expert_reviewed} yes={t.reviewed} no={t.notReviewed} />
                {isFlagged(word) && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">
                    {t.flagged}
                  </span>
                )}
                {exampleShowsAnotherForm(word) && (
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-800">
                    {t.exampleAnotherForm}
                  </span>
                )}
                {!word.translit_en && !word.translit_bn && (
                  <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-800">
                    {t.noTransliteration}
                  </span>
                )}
                <span className="text-ink/40">{word.status}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {found.length > limit && (
        <button
          type="button"
          onClick={() => setLimit(limit + 100)}
          className="mt-4 w-full rounded-lg border border-ink/15 px-3 py-2 text-sm"
        >
          +100
        </button>
      )}
    </div>
  );
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<[string, string]>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-ink/50">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-2 py-1.5"
      >
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Tri({
  label,
  value,
  onChange,
  t,
}: {
  label: string;
  value: 'any' | 'yes' | 'no';
  onChange: (value: 'any' | 'yes' | 'no') => void;
  t: { all: string };
}) {
  return (
    <label className="block">
      <span className="text-ink/50">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as 'any' | 'yes' | 'no')}
        className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-2 py-1.5"
      >
        <option value="any">{t.all}</option>
        <option value="yes">✓</option>
        <option value="no">✗</option>
      </select>
    </label>
  );
}

function Badge({ on, yes, no }: { on: boolean; yes: string; no: string }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 ${on ? 'bg-emerald-100 text-emerald-800' : 'bg-ink/5 text-ink/50'}`}
    >
      {on ? yes : no}
    </span>
  );
}
