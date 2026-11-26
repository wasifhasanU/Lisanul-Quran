import { ATTRIBUTIONS } from '@lisanul/shared';

/**
 * Credits / About.
 *
 * Tanzil and the Quranic Arabic Corpus both require their source to be named
 * and linked wherever their data is used, so this screen is a licence
 * obligation rather than a nicety. Keep the links live.
 */
export function Credits() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold">কৃতজ্ঞতা স্বীকার / Credits</h1>
        <p className="mt-2 text-sm text-ink/60">
          Quranic text, word meanings and grammatical data come from the sources below. Nothing in
          this app is generated or edited by us without an expert.
        </p>
      </header>

      <ul className="space-y-6">
        {ATTRIBUTIONS.map((source) => (
          <li
            key={source.id}
            className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm"
            data-testid={`credit-${source.id}`}
          >
            <p className="text-xs font-medium uppercase tracking-wide text-brand">
              {source.used_for}
            </p>
            <h2 className="mt-1 text-lg font-semibold">
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer noopener"
                className="underline underline-offset-2 hover:text-brand"
              >
                {source.name}
              </a>
            </h2>
            <p className="mt-2 text-sm text-ink/70">
              <span className="font-medium">Licence:</span> {source.licence}
            </p>
            {source.notice && <p className="mt-2 text-xs text-ink/50">{source.notice}</p>}
            {source.pending && (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                {source.pending}
              </p>
            )}
          </li>
        ))}
      </ul>

      <p className="mt-8 text-xs text-ink/50">
        Recitation audio, when enabled, is streamed from its provider and credited in the player. We
        do not re-host recitation files.
      </p>
    </main>
  );
}
