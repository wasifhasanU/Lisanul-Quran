import fs from 'node:fs';
import { buildDataset, summarise, type Dataset } from './build.ts';
import { DATASET_FILE } from './config.ts';
import { writeCsv } from './csv.ts';
import { explainMissing, fetchSources } from './fetch.ts';
import { importDataset } from './import.ts';

/**
 * Seed import CLI.
 *
 *   pnpm sources  download/verify the source files
 *   pnpm dataset  assemble the dataset into out/seed-words.json
 *   pnpm load     write it to Supabase (needs .env)
 *   pnpm csv      write the expert review sheet
 *   pnpm all      dataset -> load -> csv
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
          `${result.levelIds.size} levels, ${result.unitsCreated} units` +
          (result.unitsRemoved > 0 ? ` (${result.unitsRemoved} emptied ones removed)` : '') +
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

    case 'csv': {
      const file = writeCsv(loadDataset());
      console.log(`Wrote ${file}`);
      return;
    }

    case 'all': {
      await run('dataset');
      await run('load');
      await run('csv');
      return;
    }

    default:
      throw new Error(`Unknown command "${command}". Use sources | dataset | load | csv | all.`);
  }
}

const command = process.argv[2] ?? 'all';
run(command).catch((error: unknown) => {
  console.error(`\n${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
