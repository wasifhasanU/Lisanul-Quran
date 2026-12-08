import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));

export const ROOT = path.resolve(here, '..');
export const RAW_DIR = path.join(ROOT, 'data', 'raw');
export const OUT_DIR = path.join(ROOT, 'out');

export const DATASET_FILE = path.join(OUT_DIR, 'seed-words.json');
export const CSV_FILE = path.join(OUT_DIR, 'seed-words-review.csv');

/**
 * How many standalone words the taught level holds.
 *
 * Raised from 100 to 500 once the first hundred were verified end to end. The
 * words are taken in frequency order, so the first hundred are unchanged and
 * the next four hundred continue down the same list; a learner who has already
 * started simply finds the path longer.
 */
export const WORD_COUNT = 500;

/**
 * How far down the frequency list to look for words.
 *
 * The course publishes WORD_COUNT of them; the rest are only candidates, so a
 * subject that runs thin — the vocabulary of prayer, say — can be filled from
 * further down rather than left as a handful.
 */
export const CANDIDATE_POOL = 1400;

/**
 * How many attached prefixes and suffixes come in as unpublished building
 * blocks. These are the ones frequent enough to be worth an expert's time.
 */
export const BUILDING_BLOCK_COUNT = 50;
/** Words per unit, for the two sets that arrive unpublished. */
export const UNIT_SIZE = 10;
/**
 * Words in a lesson, as the learner app teaches them.
 *
 * The journey's regions are cut to whole lessons, so a lesson never straddles
 * two places. It must stay in step with WORDS_PER_LESSON in the learner app.
 */
export const WORDS_PER_LESSON = 5;
/** Bumping this makes every import_key new, so bump it only to re-key on purpose. */
export const IMPORT_VERSION = 'seed-v1';

export function ensureDirs(): void {
  for (const dir of [RAW_DIR, OUT_DIR]) fs.mkdirSync(dir, { recursive: true });
}

/** Reads .env without adding a dependency. Values are never logged. */
export function loadEnv(): void {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const match = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    const [, key, rawValue] = match;
    const value = (rawValue ?? '').replace(/^["']|["']$/g, '');
    if (key && value && !process.env[key]) process.env[key] = value;
  }
}

export interface DbConfig {
  url: string;
  secretKey: string;
}

export function readDbConfig(): DbConfig {
  loadEnv();
  const url = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      'Missing database configuration.\n' +
        'Fill in scripts/seed-import/.env:\n' +
        '  SUPABASE_SECRET_KEY=<your secret / service-role key>\n' +
        '  SUPABASE_URL=https://wvobneccexkdhirczvxe.supabase.co\n' +
        'The file is gitignored. Do not paste the key anywhere else.',
    );
  }
  return { url, secretKey };
}
