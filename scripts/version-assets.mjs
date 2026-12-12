// Keep the plain HTML usable directly and give changed files a fresh cache key.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const index = new URL('index.html', root);
const source = readFileSync(index, 'utf8');
const asset = /\b(src|href)="((?:js\/[\w-]+\.js|styles\.css|icon-180\.png))(?:\?v=[\da-f]+)?"/g;
const html = source.replace(asset, (_, attribute, path) => {
  const contents = readFileSync(new URL(path, root));
  const hash = createHash('sha256').update(contents).digest('hex').slice(0, 12);
  return `${attribute}="${path}?v=${hash}"`;
});

if (html !== source) {
  if (process.argv.includes('--check')) {
    console.error('Stale asset links in index.html. Run node scripts/version-assets.mjs.');
    process.exitCode = 1;
  } else {
    writeFileSync(index, html);
  }
}
