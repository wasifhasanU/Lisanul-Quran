# @lisanul/db-tests

Row Level Security tests that go through the real Supabase API — the same HTTP
path the apps use, with real JWTs — rather than talking to Postgres directly.

They prove the rule from CLAUDE.md that matters most: **a logged-out visitor and
a learner can never read a word that is not published.**

There are two layers of RLS tests in this repo:

| Layer | Where | Runs with | Needs |
| --- | --- | --- | --- |
| In-database (pgTAP) | `supabase/tests/*.test.sql` | `pnpm db:test` | Docker |
| Through the API (Vitest) | this package | `pnpm test` | a running Supabase |

## Running them

```bash
supabase start      # or: pnpm db:start   (needs Docker)
pnpm db:reset       # apply migrations
pnpm test:rls
```

With no database reachable the suite **skips** with a message instead of
failing, so `pnpm test` stays useful on a machine without Docker. It never
passes silently: a skipped run says so.

Configuration is read from, in order:

1. `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in the
   environment
2. the output of `supabase status -o env`

The service role key is used only to create test users and fixtures — never to
assert what a learner can see. Every assertion is made through an anon-key
client, exactly as the learner app would.
