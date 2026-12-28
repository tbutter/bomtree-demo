#!/usr/bin/env node
// Update web/app/public/store.json from a manifest.json emitted by bomtree-system's
// setup/build-demo-image.sh, then verify the resulting store with waarm64's parser.
//
// Usage:
//   node scripts/update-demo-image.mjs <path-or-url-to-manifest.json> [base-url]
//
// Example:
//   node scripts/update-demo-image.mjs https://disks.demo.bomtree.org/manifest.json

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STORE_PATH = join(ROOT, 'web/app/public/store.json');

const [, , manifestArg, baseUrlArg] = process.argv;
if (!manifestArg) {
  console.error('Usage: node scripts/update-demo-image.mjs <path-or-url-to-manifest.json> [base-url]');
  process.exit(2);
}
const baseUrl = (baseUrlArg ?? 'https://disks.demo.bomtree.org').replace(/\/+$/, '');

let manifestText;
if (/^https?:\/\//.test(manifestArg)) {
  const res = await fetch(manifestArg);
  if (!res.ok) throw new Error(`Failed to fetch ${manifestArg}: HTTP ${res.status}`);
  manifestText = await res.text();
} else {
  manifestText = await readFile(manifestArg, 'utf8');
}
const manifest = JSON.parse(manifestText);
for (const field of ['filename', 'sha256', 'size_bytes']) {
  if (!manifest[field]) throw new Error(`manifest.json missing required field: ${field}`);
}
const sizeBytes = Number(manifest.size_bytes);
if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
  throw new Error(`Invalid size_bytes in manifest.json: ${manifest.size_bytes}`);
}
const imageUrl = `${baseUrl}/${manifest.filename}`;

const store = JSON.parse(await readFile(STORE_PATH, 'utf8'));
const entry = store.demos.find((d) => d.demo?.id === 'bomtree-os');
if (!entry) throw new Error('store.json is missing demo id "bomtree-os"');

const disk = entry.disks[0];
disk.name = manifest.filename;
disk.url = imageUrl;
disk.sha256 = String(manifest.sha256).replace(/^sha256:/, '');
disk.identity = {
  kind: 'url',
  path: imageUrl,
  bytes: sizeBytes,
};
if (Number.isSafeInteger(Number(manifest.virtual_bytes)) && Number(manifest.virtual_bytes) > 0) {
  disk.size = Number(manifest.virtual_bytes);
}
entry.demo.download = sizeBytes;

const nextText = JSON.stringify(store, null, 2) + '\n';

// Validate with waarm64's own schema parser when Node supports TS stripping.
try {
  const { parseStore } = await import('../web/app/demo-store.ts');
  const parsed = parseStore(nextText, 'https://demo.bomtree.org/store.json');
  if (parsed.skipped.length > 0 || parsed.demos.length === 0) {
    throw new Error(`store.json validation failed: skipped=${parsed.skipped.length}`);
  }
} catch (err) {
  if (err?.code !== 'ERR_UNKNOWN_FILE_EXTENSION') throw err;
  console.warn('Note: skipped TS parseStore validation on this Node version (requires Node >=22.6 experimental stripping or >=24).');
}

await writeFile(STORE_PATH, nextText, 'utf8');
console.log(`Updated ${STORE_PATH}`);
console.log(`  url:      ${imageUrl}`);
console.log(`  download: ${sizeBytes} bytes`);
console.log(`  sha256:   ${disk.sha256}`);
