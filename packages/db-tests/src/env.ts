import { execFileSync } from 'node:child_process';

export interface DbTestConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
}

/** Why the suite is skipped, when it is. */
export let skipReason: string | null = null;

/**
 * Supabase has two generations of API keys, and both work here:
 *
 *   legacy JWT   ANON_KEY            / SERVICE_ROLE_KEY
 *   current      PUBLISHABLE_KEY     / SECRET_KEY        (sb_publishable_… / sb_secret_…)
 *
 * Nothing in these tests inspects a key's contents — it is passed to
 * supabase-js as an opaque string — so either generation is accepted
 * wherever a key is read.
 */
function pick(
  source: (name: string) => string | undefined,
  ...names: string[]
): string | undefined {
  for (const name of names) {
    const value = source(name);
    if (value) return value;
  }
  return undefined;
}

function fromEnvironment(): DbTestConfig | null {
  const read = (name: string) => process.env[name];

  const url = pick(read, 'SUPABASE_URL', 'SUPABASE_API_URL');
  const anonKey = pick(read, 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY');
  const serviceRoleKey = pick(read, 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY');

  if (url && anonKey && serviceRoleKey) {
    return { url, anonKey, serviceRoleKey };
  }
  return null;
}

/** Asks the Supabase CLI for the local stack's URL and keys. */
function fromCli(): DbTestConfig | null {
  let raw: string;
  try {
    raw = execFileSync('supabase', ['status', '-o', 'env'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 20_000,
    });
  } catch {
    skipReason =
      'no local Supabase reachable — run `pnpm db:start` (needs Docker), or set ' +
      'SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) and ' +
      'SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).';
    return null;
  }

  const values = new Map<string, string>();
  for (const line of raw.split('\n')) {
    const match = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
    if (match?.[1] && match[2]) values.set(match[1], match[2]);
  }

  const read = (name: string) => values.get(name);

  // Newer CLI versions report PUBLISHABLE_KEY / SECRET_KEY; older ones report
  // ANON_KEY / SERVICE_ROLE_KEY. Accept whichever this CLI emits.
  const url = read('API_URL');
  const anonKey = pick(read, 'PUBLISHABLE_KEY', 'ANON_KEY');
  const serviceRoleKey = pick(read, 'SECRET_KEY', 'SERVICE_ROLE_KEY');

  if (!url || !anonKey || !serviceRoleKey) {
    skipReason = 'local Supabase is running but did not report its URL and keys.';
    return null;
  }

  return { url, anonKey, serviceRoleKey };
}

export function resolveConfig(): DbTestConfig | null {
  return fromEnvironment() ?? fromCli();
}

export const config = resolveConfig();
