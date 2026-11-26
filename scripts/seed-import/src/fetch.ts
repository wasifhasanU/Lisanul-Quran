import fs from 'node:fs';
import path from 'node:path';
import { ensureDirs, RAW_DIR } from './config.ts';
import { SOURCES, type SourceDef, type SourceKey } from './sources.ts';

/**
 * Brings the raw source files into data/raw.
 *
 * Only Tanzil can be fetched unattended. The Corpus asks for a contact e-mail
 * and QUL requires a signed-in account, so those two are placed by hand — the
 * script tells you exactly what to do and refuses to carry on without them,
 * rather than quietly importing a half-empty dataset.
 */

export interface FetchReport {
  ready: SourceKey[];
  missing: SourceKey[];
}

export async function fetchSources(): Promise<FetchReport> {
  ensureDirs();

  const ready: SourceKey[] = [];
  const missing: SourceKey[] = [];

  for (const key of Object.keys(SOURCES) as SourceKey[]) {
    const source: SourceDef = SOURCES[key];
    const target = path.join(RAW_DIR, source.file);

    if (fs.existsSync(target) && fs.statSync(target).size > 0) {
      console.log(`  ✓ ${source.file} (already present)`);
      ready.push(key);
      continue;
    }

    if (source.obtain === 'auto' && source.downloadUrl) {
      process.stdout.write(`  … downloading ${source.file} `);
      const response = await fetch(source.downloadUrl, {
        headers: { 'User-Agent': 'lisanul-quran-seed-import' },
      });
      if (!response.ok) {
        console.log(`FAILED (HTTP ${response.status})`);
        missing.push(key);
        continue;
      }
      const body = Buffer.from(await response.arrayBuffer());
      fs.writeFileSync(target, body);
      console.log(`(${body.length.toLocaleString()} bytes)`);
      ready.push(key);
      continue;
    }

    console.log(`  ✗ ${source.file} — must be placed by hand`);
    missing.push(key);
  }

  return { ready, missing };
}

export function explainMissing(missing: SourceKey[]): string {
  if (missing.length === 0) return '';
  const blocks = missing.map((key) => {
    const source: SourceDef = SOURCES[key];
    return [
      `${source.name}`,
      `  licence: ${source.licence}`,
      source.instructions ?? `  Obtain from ${source.url}`,
    ].join('\n');
  });
  return ['', 'Source files still needed:', '', ...blocks].join('\n');
}
