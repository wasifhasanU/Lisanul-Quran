import { useState } from 'react';
import { FontCheck } from './components/FontCheck.tsx';
import { Credits } from './components/Credits.tsx';
import { ReviewQueue } from './components/ReviewQueue.tsx';

type Screen = 'queue' | 'fonts' | 'credits';

export function App() {
  const [screen, setScreen] = useState<Screen>('queue');

  return (
    <div className="min-h-screen">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="text-sm font-semibold">Lisanul Quran — Expert Portal</span>
          <nav className="flex gap-1">
            {(
              [
                ['queue', 'Review queue'],
                ['fonts', 'Font check'],
                ['credits', 'Credits'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setScreen(id)}
                aria-current={screen === id ? 'page' : undefined}
                className={`rounded-full px-3 py-1.5 text-xs transition ${
                  screen === id ? 'bg-brand text-white' : 'text-ink/60 hover:bg-ink/5'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {screen === 'queue' && <ReviewQueue />}
      {screen === 'fonts' && <FontCheck />}
      {screen === 'credits' && <Credits />}
    </div>
  );
}
