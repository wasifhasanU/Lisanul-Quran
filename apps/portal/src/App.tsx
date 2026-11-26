import { FontCheck } from './components/FontCheck.tsx';

/**
 * Foundation only — no editing or review features yet. Shows the font check so
 * experts can confirm Arabic harakat render correctly on their machines.
 */
export function App() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto max-w-2xl px-4 py-3 text-sm font-semibold">
          Lisanul Quran — Expert Portal
        </div>
      </header>
      <FontCheck />
    </div>
  );
}
