import fs from 'node:fs';
import path from 'node:path';
import { buildDataset, summarise, type Dataset } from './build.ts';
import { DATASET_FILE, OUT_DIR } from './config.ts';
import { writeCsv } from './csv.ts';
import { explainMissing, fetchSources } from './fetch.ts';
import { backupCourse, importDataset } from './import.ts';
import { loadCorpus } from './parse/corpus.ts';
import { countSurahs, summariseSurahCounts, writeSurahCounts } from './surah-counts.ts';

/**
 * Seed import CLI.
 *
 *   pnpm backup   copy the course out of the database, before changing it
 *   pnpm sources  download/verify the source files
 *   pnpm dataset  assemble the dataset into out/seed-words.json
 *   pnpm load     write it to Supabase (needs .env)
 *   pnpm csv      write the expert review sheet
 *   pnpm surahs   write the learner app's per-surah occurrence counts
 *   pnpm all      dataset -> load -> csv -> surahs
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

    case 'load': {
      const dataset = loadDataset();
      console.log(`Importing ${dataset.words.length} words…`);
      const result = await importDataset(dataset);
      console.log(
        `  inserted ${result.inserted}, updated ${result.updated}, ` +
          (result.leftAlone > 0 ? `${result.leftAlone} left entirely to their experts, ` : '') +
          `${result.regionsWritten} regions, ${result.unitsCreated} units` +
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

    case 'csv': {
      const file = writeCsv(loadDataset());
      console.log(`Wrote ${file}`);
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
          'Use backup | sources | dataset | load | csv | surahs | all.',
      );
  }
}

const command = process.argv[2] ?? 'all';
run(command).catch((error: unknown) => {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
