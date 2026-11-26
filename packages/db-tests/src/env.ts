import { execFileSync } from 'node:child_process';

export interface DbTestConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
}

/** Why the suite is skipped, when it is. */
export let skipReason: string | null = null;

function fromEnvironment(): DbTestConfig | null {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY) {
    return {
      url: SUPABASE_URL,
      anonKey: SUPABASE_ANON_KEY,
      serviceRoleKey: SUPABASE_SERVICE_ROLE_KEY,
    };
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
      'SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.';
    return null;
  }

  const values = new Map<string, string>();
  for (const line of raw.split('\n')) {
    const match = /^([A-Z_]+)="?(.*?)"?$/.exec(line.trim());
    if (match?.[1] && match[2]) values.set(match[1], match[2]);
  }

  const url = values.get('API_URL');
  const anonKey = values.get('ANON_KEY');
  const serviceRoleKey = values.get('SERVICE_ROLE_KEY');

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
