import { useState } from 'react';
import { FontCheck } from './components/FontCheck.tsx';
import { Credits } from './components/Credits.tsx';

type Screen = 'fonts' | 'credits';

/**
 * Foundation only — no lessons yet. One screen at a time (CLAUDE.md rule 4).
 */
export function App() {
  const [screen, setScreen] = useState<Screen>('fonts');

  return (
    <div className="min-h-screen">
      {screen === 'fonts' ? <FontCheck /> : <Credits />}

      <nav className="mx-auto flex max-w-2xl justify-center gap-2 px-4 pb-12">
        {(
          [
            ['fonts', 'Font check'],
            ['credits', 'Credits'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setScreen(id)}
            aria-current={screen === id ? 'page' : undefined}
            className={`rounded-full px-4 py-2 text-sm transition ${
              screen === id ? 'bg-brand text-white' : 'bg-ink/5 text-ink/70 hover:bg-ink/10'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
