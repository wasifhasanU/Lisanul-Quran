import fs from 'node:fs';
import path from 'node:path';
import { buildDataset, summarise, type Dataset } from './build.ts';
import { DATASET_FILE, OUT_DIR } from './config.ts';
import { writeCsv } from './csv.ts';
import { explainMissing, fetchSources } from './fetch.ts';
import { freeze, FROZEN_FILE, readFrozen, writeFrozen } from './frozen.ts';
import { reviewGlosses, writeGlossReview } from './glosses.ts';
import { backupCourse, importDataset } from './import.ts';
import { inviteAdmin } from './invite.ts';
import { loadCorpus } from './parse/corpus.ts';
import { countSurahs, summariseSurahCounts, writeSurahCounts } from './surah-counts.ts';

/**
 * Seed import CLI.
 *
 *   pnpm backup   copy the course out of the database, before changing it
 *   pnpm sources  download/verify the source files
 *   pnpm dataset  assemble the dataset into out/seed-words.json
 *   pnpm freeze   write the arranged path down, so it never moves again
 *   pnpm glosses  review the meanings that read like a verse, for an expert
 *   pnpm load     write it to Supabase (needs .env)
 *   pnpm csv      write the expert review sheet
 *   pnpm surahs   write the learner app's per-surah occurrence counts
 *   pnpm all      dataset -> load -> csv -> surahs
 *
 *   pnpm admin <email>   invite the very first portal admin (needs .env)
 *
 * The verbs avoid `fetch` and `import`, which are built-in pnpm commands and
 * would shadow these scripts.
 */

function loadDataset(): Dataset {
  if (!fs.existsSync(DATASET_FILE)) {
    throw new Error(`No dataset at ${DATASET_FILE}. Run "pnpm dataset" first.`);
  }
  return JSON.parse(fs.readFileSync(DATASET_FILE, 'utf8')) as Dataset;
}

async function run(command: string): Promise<void> {
  switch (command) {
    case 'sources': {
      console.log('Fetching sources…');
      const report = await fetchSources();
      if (report.missing.length > 0) {
        console.log(explainMissing(report.missing));
        process.exitCode = 1;
      }
      return;
    }

    case 'backup': {
      const course = await backupCourse();
      const when = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const file = path.join(OUT_DIR, `course-backup-${when}.json`);
      fs.mkdirSync(OUT_DIR, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(course, null, 2), 'utf8');
      console.log(
        `Wrote ${file}\n  ${course.words.length} words, ${course.levels.length} levels, ` +
          `${course.units.length} units, ${course.regions.length} regions, ` +
          `${course.examples.length} examples`,
      );
      return;
    }

    case 'dataset': {
      const report = await fetchSources();
      if (report.missing.length > 0) {
        console.log(explainMissing(report.missing));
        throw new Error('Cannot build without every source file.');
      }
      console.log('\nBuilding dataset…');
      const dataset = buildDataset();
      console.log(summarise(dataset).join('\n'));
      console.log(`\nWrote ${DATASET_FILE}`);
      return;
    }

    case 'freeze': {
      const dataset = loadDataset();
      const already = readFrozen();
      const taught = dataset.words.filter((word) => word.set === 'level-1');
      const fresh = taught.filter((word) => !already || !(word.import_key in already.words));
      if (already && fresh.length === 0) {
        console.log(`Nothing new to settle — ${FROZEN_FILE} already holds every taught word.`);
        return;
      }

      const written = freeze({ words: taught });
      writeFrozen(written);
      console.log(
        `Wrote ${FROZEN_FILE}\n  ${Object.keys(written.words).length} words. ` +
          (already
            ? `${fresh.length} newly settled, on the end of the path.`
            : 'The path is now authored: it is read from this file from here on, and ' +
              'does not move again.'),
      );
      return;
    }

    case 'load': {
      const dataset = loadDataset();
      console.log(`Importing ${dataset.words.length} words…`);
      const result = await importDataset(dataset);
      console.log(
        `  inserted ${result.inserted}, updated ${result.updated}, ` +
          (result.leftAlone > 0 ? `${result.leftAlone} left entirely to their experts, ` : '') +
          `${result.unitsCreated} units` +
          (result.unitsRemoved > 0 ? ` (${result.unitsRemoved} emptied ones removed)` : '') +
          (result.levelsRemoved > 0 ? `, ${result.levelsRemoved} emptied level(s) removed` : '') +
          `, ${result.examplesWritten} examples, ${result.surahsWritten} surah names`,
      );
      if (result.protectedWords > 0) {
        console.log(
          `  ${result.protectedFields} field(s) across ${result.protectedWords} word(s) were ` +
            'left as an expert left them',
        );
      }
      if (result.retired.length > 0) {
        console.log(
          `  unpublished ${result.retired.length} word(s) this import no longer produces: ` +
            result.retired.join(' '),
        );
      }
      return;
    }

    case 'surahs': {
      const report = await fetchSources();
      if (report.missing.includes('corpus')) {
        console.log(explainMissing(report.missing));
        throw new Error('Cannot count surahs without the corpus morphology file.');
      }
      console.log('Counting each surah…');
      const counts = countSurahs(loadCorpus());
      const file = writeSurahCounts(counts);
      console.log(summariseSurahCounts(counts).join('\n'));
      console.log(`Wrote ${file}`);
      return;
    }

    case 'glosses': {
      const dataset = loadDataset();
      const published = dataset.words.filter((word) => word.status === 'published');
      const reviews = reviewGlosses(published);
      const file = writeGlossReview(reviews);
      const withSuggestion = reviews.filter((review) => review.suggestion_en).length;
      console.log(
        `Wrote ${file}\n  ${reviews.length} of ${published.length} glosses read like a verse ` +
          `rather than a word.\n  ${withSuggestion} have a plainer gloss the source itself ` +
          `gave; ${reviews.length - withSuggestion} do not, and are left empty for an expert.\n` +
          '  Nothing was changed: this is a review.',
      );
      return;
    }

    case 'csv': {
      const file = writeCsv(loadDataset());
      console.log(`Wrote ${file}`);
      return;
    }

    case 'admin': {
      const email = process.argv[3];
      if (!email) {
        throw new Error('Which address? Use: pnpm admin someone@example.com');
      }
      const result = await inviteAdmin(email);
      console.log(
        result.what === 'invited'
          ? `Invited ${result.email} as an admin.\n` +
              `  The link in the email lands on ${result.landing}, where they choose ` +
              'their own password.\n' +
              '  Nobody here set, saw or asked for a password.'
          : `${result.email} already had an account; it is now an admin.\n` +
              `  A set-a-new-password link was sent, landing on ${result.landing}.`,
      );
      return;
    }

    case 'all': {
      await run('dataset');
      await run('load');
      await run('csv');
      await run('surahs');
      return;
    }

    default:
      throw new Error(
        `Unknown command "${command}". ` +
          'Use backup | sources | dataset | load | csv | surahs | admin | all.',
      );
  }
}

const command = process.argv[2] ?? 'all';
run(command).catch((error: unknown) => {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
