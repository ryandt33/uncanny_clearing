// A local, self-contained viewer for a suite run. Images stay next to the report.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

export function report(data, dir) {
  const source = readFileSync(new URL('./report.html', import.meta.url), 'utf8');
  const payload = JSON.stringify(data).replaceAll('<', '\\u003c');
  writeFileSync(
    join(dir, 'index.html'),
    source.replace('/*RESULTS*/null', () => payload),
  );
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || '.bench/suite';
  report(JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8')), dir);
}
