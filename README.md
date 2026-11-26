# Lisanul Quran

Learn the words of the Quran, in Bangla and English.

Two apps over one Supabase backend:

| | | |
| --- | --- | --- |
| `apps/learner` | what learners use — installable PWA, later wrapped as an Android APK | http://localhost:5173 |
| `apps/portal` | where hafiz/alem experts add, review and approve words | http://localhost:5174 |
| `packages/shared` | types, Supabase client, constants, the shared font layer | |
| `packages/db-tests` | Row Level Security tests through the real API | |
| `supabase/` | migrations, RLS policies, pgTAP tests | |

The project rules — what may never be invented, what learners may see, how Arabic
must render — are in [CLAUDE.md](CLAUDE.md). Read that first.

## Getting started

```bash
pnpm install
pnpm dev          # both apps
```

Both apps run without a backend today: they show the font check page, which is
there so Arabic harakat and Bangla conjuncts can be verified on a real device.

### Connecting Supabase

1. Create a project at [supabase.com](https://supabase.com), or run it locally
   with `pnpm db:start` (needs Docker).
2. Copy the env files and fill in the URL and **anon** key:

   ```bash
   cp apps/learner/.env.example apps/learner/.env
   cp apps/portal/.env.example apps/portal/.env
   ```

   Never put a service role key in either app — it bypasses Row Level Security.
3. Link the project and push the schema:

   ```bash
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <your-project-ref>
   pnpm db:push:remote
   ```

   `db push` targets the **local** stack by default, so the two are kept
   separate and named: `db:push:remote` for the linked project (it will ask for
   the database password), `db:push:local` for a local stack started with
   `pnpm db:start`.
4. Sign up in the portal, then promote yourself from the SQL editor:

   ```sql
   update public.profiles set role = 'admin' where id = '<your-user-uuid>';
   ```

## Tests

```bash
pnpm test        # unit tests, plus the API-level RLS tests when a database is up
pnpm db:test     # pgTAP tests inside the database (needs Docker)
pnpm lint
pnpm typecheck
```

The RLS tests are the ones that matter: they prove a logged-out visitor and a
learner can never read a word that is not published. The Vitest suite skips —
loudly — when no database is reachable, so a skipped run is never mistaken for a
passing one.

## The Quran font

Arabic currently renders in **Amiri Quran**, which carries full harakat. The slot
to swap in KFGQPC Uthmanic Hafs is
[`packages/shared/src/styles/fonts.css`](packages/shared/src/styles/fonts.css) —
drop the font file in `src/styles/fonts/` and uncomment two blocks. Nothing else
in either app names a font family.
