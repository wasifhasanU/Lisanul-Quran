import { useEffect, useState } from 'react';
import { useSession } from '../session.tsx';
import { loadSurahs, saveSurahName, type Surah } from '../data/words.ts';

/**
 * The 114 Bangla surah names.
 *
 * No source has them, so the import leaves the column empty and the app falls
 * back to the Latin name. This page exists so an expert can write them — the
 * one place in the project where Quranic content is typed rather than
 * imported, and by the people whose job that is.
 */
export function SurahNames() {
  const { t } = useSession();
  const [surahs, setSurahs] = useState<Surah[] | null>(null);
  const [saving, setSaving] = useState<number | null>(null);

  useEffect(() => {
    void loadSurahs()
      .then(setSurahs)
      .catch(() => setSurahs([]));
  }, []);

  async function save(number: number, value: string) {
    setSaving(number);
    try {
      await saveSurahName(number, value.trim() === '' ? null : value.trim());
      setSurahs((current) =>
        (current ?? []).map((s) =>
          s.number === number ? { ...s, name_bn: value.trim() || null } : s,
        ),
      );
    } finally {
      setSaving(null);
    }
  }

  if (surahs === null) return <p className="p-6 text-sm text-ink/50">{t.loading}</p>;

  const written = surahs.filter((s) => s.name_bn).length;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <p className="mb-4 rounded-xl bg-white p-4 text-xs text-ink/60">{t.surahNameHint}</p>
      <p className="mb-2 text-xs text-ink/50">
        {written} / {surahs.length}
      </p>
      <ul className="space-y-1">
        {surahs.map((surah) => (
          <li key={surah.number} className="flex items-center gap-3 rounded-lg bg-white px-3 py-2">
            <span className="w-8 text-xs text-ink/40">{surah.number}</span>
            <span lang="ar" dir="rtl" className="font-quran w-28 text-lg">
              {surah.name_arabic}
            </span>
            <span className="w-32 text-xs text-ink/60">{surah.name_simple}</span>
            <input
              defaultValue={surah.name_bn ?? ''}
              placeholder={t.banglaName}
              onBlur={(event) => void save(surah.number, event.target.value)}
              data-testid={`surah-${surah.number}`}
              className="flex-1 rounded-lg border border-ink/15 px-3 py-1.5 text-sm"
            />
            {saving === surah.number && <span className="text-[11px] text-ink/40">{t.saving}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
