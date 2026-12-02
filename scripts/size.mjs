// Prints raw and gzip sizes of the built bundles; used in CI.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = process.argv[2] ?? 'packages/core/dist';
const kb = (n) => `${(n / 1024).toFixed(2)} kB`;
const rows = readdirSync(dir)
  .filter((f) => /\.(js|css)$/.test(f))
  .map((f) => {
    const buf = readFileSync(join(dir, f));
    return { file: f, size: kb(statSync(join(dir, f)).size), gzip: kb(gzipSync(buf).length) };
  });

console.table(rows);

if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import('node:fs');
  const md = [
    '### Bundle size',
    '',
    '| File | Size | Gzip |',
    '| --- | --- | --- |',
    ...rows.map((r) => `| ${r.file} | ${r.size} | ${r.gzip} |`),
    '',
  ].join('\n');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
}
