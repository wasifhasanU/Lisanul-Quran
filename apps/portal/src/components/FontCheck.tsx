/**
 * Font rendering check.
 *
 * The Arabic and Bangla strings below are rendering samples, not lesson
 * content — they exist so harakat placement and joined letterforms can be
 * eyeballed before any real content exists (CLAUDE.md rule 1).
 */

interface Sample {
  readonly id: string;
  readonly lang: 'ar' | 'bn';
  readonly text: string;
  readonly note: string;
}

const SAMPLES: readonly Sample[] = [
  {
    id: 'ar-rabb',
    lang: 'ar',
    text: 'رَبِّ الْعَالَمِينَ',
    note: 'Fatha, kasra, shadda and sukun should each sit on the right letter, and the letters should join into words rather than stand apart.',
  },
  {
    id: 'bn-protipalok',
    lang: 'bn',
    text: 'প্রতিপালক',
    note: 'The প্র conjunct and the ি vowel sign should form one shape, not stack oddly.',
  },
];

const SIZES = [
  { label: 'Lesson size', className: 'text-5xl' },
  { label: 'Body size', className: 'text-2xl' },
  { label: 'Small', className: 'text-base' },
] as const;

export function FontCheck() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <header className="mb-10">
        <h1 className="text-2xl font-semibold">ফন্ট পরীক্ষা / Font check</h1>
        <p className="mt-2 text-sm text-ink/60">
          Arabic renders in the Quran font with full harakat; Bangla renders in Hind Siliguri.
        </p>
      </header>

      <div className="space-y-10">
        {SAMPLES.map((sample) => (
          <section
            key={sample.id}
            className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm"
            data-testid={`sample-${sample.id}`}
          >
            <p className="mb-4 text-xs font-medium uppercase tracking-wide text-brand">
              {sample.lang === 'ar' ? 'Arabic — font-quran' : 'Bangla — font-bangla'}
            </p>

            <div className="space-y-5">
              {SIZES.map((size) => (
                <div key={size.label}>
                  <p
                    lang={sample.lang}
                    dir={sample.lang === 'ar' ? 'rtl' : 'ltr'}
                    className={`${size.className} ${
                      sample.lang === 'ar' ? 'font-quran leading-[2]' : 'font-bangla leading-snug'
                    }`}
                  >
                    {sample.text}
                  </p>
                  <p className="mt-1 text-[11px] text-ink/40">{size.label}</p>
                </div>
              ))}
            </div>

            <p className="mt-5 border-t border-ink/10 pt-4 text-sm text-ink/60">{sample.note}</p>
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-2xl border border-dashed border-ink/20 p-6 text-sm text-ink/60">
        <h2 className="mb-2 font-semibold text-ink">What to look for</h2>
        <ul className="list-inside list-disc space-y-1">
          <li>Every harakat is present and sits directly over or under its letter.</li>
          <li>The shadda on بِّ is not clipped by the line above.</li>
          <li>Arabic letters join into words — no isolated, boxy letterforms.</li>
          <li>Bangla conjuncts form single glyphs; no tofu boxes (□) anywhere.</li>
        </ul>
        <p className="mt-3">
          Arabic currently uses <strong>Amiri Quran</strong>. The slot to swap in KFGQPC Uthmanic
          Hafs is in <code>packages/shared/src/styles/fonts.css</code>.
        </p>
      </section>
    </main>
  );
}
