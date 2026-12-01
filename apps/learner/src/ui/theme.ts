import type { TextSize, ThemePreference } from '../store/db.ts';

/**
 * Applies theme and text size to the document.
 *
 * Dark mode uses the same palette as light — deep green and warm gold on a
 * surface that darkens, rather than a different scheme — so the app feels like
 * one thing in either mode.
 */

export function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  if (preference !== 'system') return preference;
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const TEXT_SCALE: Record<TextSize, string> = {
  small: '0.925',
  medium: '1',
  large: '1.15',
};

export function applyTheme(preference: ThemePreference, textSize: TextSize): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(preference);
  root.style.setProperty('--text-scale', TEXT_SCALE[textSize]);
}

/** Re-applies on system change while the preference is "system". */
export function watchSystemTheme(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
