# Lisanul Quran — Project Rules

A Duolingo-style app for learning the words of the Quran, in Bangla and English.
Two apps share one Supabase backend:

- `apps/learner` — what learners use (PWA, later wrapped as an Android APK)
- `apps/portal` — where hafiz/alem experts add, review and approve words
- `packages/shared` — shared types, Supabase client, constants
- `supabase/` — migrations, RLS policies, database tests

## Non-negotiable rules

### 1. Never invent Quranic content

Never invent, generate, guess or "fix" Quranic text, word meanings, translations,
transliterations, roots or occurrence counts. All content comes **only** from
experts working in the portal, or from explicitly listed sources recorded in the
`words.sources` column.

If a value is missing, leave it empty and let an expert fill it. An empty field is
correct; a plausible-looking invented field is a serious defect. This applies to
seed data, fixtures, test data, examples in documentation and code comments alike —
if sample Arabic is needed for a layout or font test, use a short, well-known
phrase and label it clearly as a rendering sample, never as lesson content.

### 2. The learner app only ever shows published words

`apps/learner` must only read words with `status = 'published'`. This is enforced
in the database by Row Level Security — never work around it, never use a service
role key in the learner app, and never add a client-side filter as the only
protection. Draft, in-review and approved words are invisible to learners and to
logged-out users, always.

### 3. Arabic always renders with full harakat in the Quran font

Arabic text is stored and displayed with its full harakat (diacritics). Never strip,
normalise or "clean" harakat. Always render Arabic with the Quran font stack
(`font-quran` / `--font-quran`), never a system or Latin fallback font, and never
re-order or transform the characters.

### 4. Keep screens clean: one main thing per screen

Each screen does one job and shows one primary action. No dense dashboards in the
learner app. Prefer whitespace and a single clear next step over density.

### 5. Everything must work offline in the learner app

The learner app is offline-first. Lessons, words and audio already fetched must work
with no network, and progress recorded offline must sync later. Never add a feature
to the learner app that silently breaks without a connection.

## Conventions

- TypeScript everywhere, `strict` on. No `any` in shared code.
- Tailwind for styling. Font families come from the `font-quran` / `font-bangla`
  utilities, not from inline font stacks.
- Shared types live in `packages/shared`; `database.types.ts` is generated from the
  database (`pnpm db:types`) and must not be hand-edited.
- Every schema change is a migration in `supabase/migrations`. Never change a
  deployed migration — add a new one.
- Every new table gets RLS enabled in the same migration that creates it, plus a
  test in `supabase/tests` or `packages/db-tests`.
- Never commit real keys. `.env.example` files only.

## Commands

```
pnpm install          # install the workspace
pnpm dev              # run both apps
pnpm test             # unit tests + RLS tests (RLS tests need a local database)
pnpm db:start         # start local Supabase (needs Docker)
pnpm db:reset         # re-apply all migrations + seed
pnpm db:test          # run the pgTAP RLS tests
pnpm lint             # eslint
pnpm format           # prettier
```
