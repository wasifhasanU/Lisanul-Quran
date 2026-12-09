# Seed import — first 100 words

Builds and imports the first 100 Quranic vocabulary words from verified sources,
as **published but not expert-reviewed** content, so lessons can be tested with
real data while experts check it in the portal.

## Rules this script follows

- **Nothing is invented.** Every value comes from a named source and is stamped
  in `words.sources`. A field with no source is left empty — never filled with a
  plausible guess (CLAUDE.md rule 1).
- **Arabic is never altered.** Buckwalter decoding is a fixed character mapping,
  and an unmapped character is a hard error rather than a silent drop.
- **Imported ≠ verified.** Every row lands with `expert_reviewed = false`.
- **No audio is re-hosted.** See "Audio" below.

## Running it

```bash
pnpm sources   # download / verify source files
pnpm dataset   # assemble out/seed-words.json
pnpm load      # write to Supabase (needs .env)
pnpm csv       # write the expert review sheet
pnpm surahs    # write the learner app's per-surah occurrence counts
pnpm all       # dataset -> load -> csv -> surahs
```

(The verbs avoid `fetch` and `import`, which are built-in pnpm commands, and
`build`, which the workspace-wide `pnpm -r build` would pick up.)

### 1. Source files

`pnpm sources` downloads what it can and tells you what it cannot:

| Source | Used for | How |
| --- | --- | --- |
| Tanzil Uthmani | Arabic ayah text | automatic |
| Quranic Arabic Corpus 0.4 | lemma, root, word type, frequency | **by hand** — the download asks for a contact e-mail |
| QUL resource 92 | English word meanings | **by hand** — needs a signed-in QUL account |
| QUL resource 94 | Bangla word meanings | **by hand** — needs a signed-in QUL account |

Place the manual files in `data/raw/` under the exact names the command prints.
Nothing in `data/raw/` is committed: each file carries its own licence and must
be fetched from its source.

### 2. Database credentials

`pnpm load` needs `.env` in this folder:

```
SUPABASE_SECRET_KEY=
SUPABASE_URL=https://wvobneccexkdhirczvxe.supabase.co
```

The file is gitignored. The secret key bypasses Row Level Security — it belongs
here and nowhere else, and must never appear in `apps/learner` or `apps/portal`.

## Why the import can publish directly

The portal's draft → published guard is an RLS policy on INSERT plus a trigger
on UPDATE. The secret key bypasses RLS, and the trigger exempts requests with no
end user, so this script writes published rows **without weakening the rule for
anyone working in the portal**. Every human edit still goes through the full
workflow.

## Re-running it

Safe. Each word carries an `import_key` inside `sources`, with a unique index on
it in the database, so a second run updates the same rows instead of creating
duplicates. Examples are replaced wholesale per word.

## Audio

No audio is downloaded or stored. Quran Foundation's Developer Terms forbid
re-hosting their recordings and cap any server-side copy at one week, and
word-by-word audio is excluded from their Content Sync route. The word's Quran
location (surah, ayah, word position) is stored on its example, which is the
reference needed to stream audio at runtime once an app is registered.

## Per-surah counts

`pnpm surahs` writes `apps/learner/src/data/quran-surah-counts.txt`: for every
item of Quranic vocabulary, how many of each surah's morphological segments it
accounts for, plus each surah's total. It is what lets the learner app say "you
now understand 48% of the words in Al-Mulk" (spec 2.1, 3.8).

It needs only the corpus morphology file, not the database. It is counted the
same way `quran_count` is, so an item's per-surah counts add up to its
`quran_count`, and the per-surah totals add up to the whole-Quran denominator
the app already uses (128,219 segments). No Quranic text, meaning or
translation is written into it — only counts of where things occur.

The file is committed, because the app ships it: regenerate it when the corpus
file is replaced, not when the course changes (it covers every item in the
Quran, taught or not).

## Output

- `out/seed-words.json` — the assembled dataset
- `out/seed-words-review.csv` — the expert review sheet, UTF-8 **with BOM** so
  Excel renders Bangla and Arabic correctly, every field alongside its source
- `apps/learner/src/data/quran-surah-counts.txt` — the per-surah counts above
