#!/usr/bin/env node
// Update web/app/public/store.json from a manifest.json emitted by bomtree-system's
// setup/build-demo-image.sh, then verify the resulting store with waarm64's parser.
//
// Usage:
//   node scripts/update-demo-image.mjs [--id <demo-id>] [--optional] <path-or-url-to-manifest.json> [base-url]
//
// Examples:
//   node scripts/update-demo-image.mjs https://disks.demo.bomtree.org/manifest.json
//   node scripts/update-demo-image.mjs --optional https://disks.demo.bomtree.org/manifest-systemd.json
//   node scripts/update-demo-image.mjs --optional https://disks.demo.bomtree.org/manifest-desktop.json

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STORE_PATH = join(ROOT, 'web/app/public/store.json');

const DEMO_TEMPLATES = {
  'bomtree-os-systemd': {
    type: 'waarm64-machine',
    version: 2,
    machine: {
      name: 'Bomtree Linux OS (systemd)',
      ncpus: 2,
      ramMiB: 1024,
      display: '2d',
      network: true,
      mouse: true,
      clock: true,
      shares: true,
      clipboard: true,
    },
    disks: [
      {
        kind: 'url',
        name: 'bomtree-os-systemd.qcow2',
        size: 1609564160,
        identity: {
          kind: 'url',
          path: 'https://disks.demo.bomtree.org/bomtree-os-systemd.qcow2',
          bytes: 0,
        },
        url: 'https://disks.demo.bomtree.org/bomtree-os-systemd.qcow2',
        readOnly: false,
        serial: 'b0a7ee000002',
        sha256: '',
      },
    ],
    demo: {
      id: 'bomtree-os-systemd',
      summary:
        'Full systemd variant of Bomtree Linux (aarch64) booting cold through EDK2 UEFI and systemd-boot into composefs (/usr) with systemd PID 1, dbus, sshd, sudo, bomtreed, systemctl soft-reboot, 2 staged OS generations, and bomtree-tour.',
      download: 0,
      view: 'screen',
      template: true,
    },
  },
  'bomtree-os-desktop': {
    type: 'waarm64-machine',
    version: 2,
    machine: {
      name: 'Bomtree Linux OS (Desktop)',
      ncpus: 2,
      ramMiB: 2048,
      display: '3d',
      network: true,
      mouse: true,
      clock: true,
      shares: true,
      clipboard: true,
    },
    disks: [
      {
        kind: 'url',
        name: 'bomtree-os-desktop.qcow2',
        size: 3221225472,
        identity: {
          kind: 'url',
          path: 'https://disks.demo.bomtree.org/bomtree-os-desktop.qcow2',
          bytes: 0,
        },
        url: 'https://disks.demo.bomtree.org/bomtree-os-desktop.qcow2',
        readOnly: false,
        serial: 'b0a7ee000003',
        sha256: '',
      },
    ],
    demo: {
      id: 'bomtree-os-desktop',
      summary:
        'Graphical Wayland desktop edition of Bomtree Linux (aarch64) booting cold through EDK2 UEFI and systemd-boot into labwc with 3D virgl/WebGL2 acceleration, greetd, GNOME Web (epiphany), foot, sfwbar, fuzzel, and offline Sway pre-cached for live bomtree desktop switching and soft-reboot.',
      download: 0,
      view: 'screen',
      template: true,
    },
  },
};

let idArg;
let optional = false;
const positionals = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i];
  if (arg === '--optional') {
    optional = true;
  } else if (arg === '--id') {
    if (i + 1 >= argv.length) {
      console.error('Error: --id requires a value');
      process.exit(2);
    }
    idArg = argv[++i];
  } else if (arg.startsWith('--id=')) {
    idArg = arg.slice('--id='.length);
    if (!idArg) {
      console.error('Error: --id requires a non-empty value');
      process.exit(2);
    }
  } else if (arg.startsWith('--')) {
    console.error(`Unknown option: ${arg}`);
    process.exit(2);
  } else {
    positionals.push(arg);
  }
}

const [manifestArg, baseUrlArg] = positionals;
if (!manifestArg || positionals.length > 2) {
  console.error(
    'Usage: node scripts/update-demo-image.mjs [--id <demo-id>] [--optional] <path-or-url-to-manifest.json> [base-url]',
  );
  process.exit(2);
}
const baseUrl = (baseUrlArg ?? 'https://disks.demo.bomtree.org').replace(/\/+$/, '');

let manifestText;
if (/^https?:\/\//.test(manifestArg)) {
  const res = await fetch(manifestArg);
  if (optional && res.status === 404) {
    console.log(`Optional manifest not found (HTTP 404), leaving store.json unchanged: ${manifestArg}`);
    process.exit(0);
  }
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
const targetId =
  idArg ??
  (manifest.desktop && manifest.desktop !== 'none'
    ? 'bomtree-os-desktop'
    : manifest.init === 'systemd'
      ? 'bomtree-os-systemd'
      : 'bomtree-os');

const store = JSON.parse(await readFile(STORE_PATH, 'utf8'));
let entry = store.demos.find((d) => d.demo?.id === targetId);
if (!entry) {
  const template = DEMO_TEMPLATES[targetId];
  if (!template) throw new Error(`store.json is missing demo id "${targetId}"`);
  entry = structuredClone(template);
  store.demos.push(entry);
}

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
  if (parsed.skipped.length > 0 || !parsed.demos.some((d) => d.def.demo.id === targetId)) {
    throw new Error(`store.json validation failed: skipped=${parsed.skipped.length}, targetId=${targetId}`);
  }
} catch (err) {
  if (err?.code !== 'ERR_UNKNOWN_FILE_EXTENSION') throw err;
  console.warn('Note: skipped TS parseStore validation on this Node version (requires Node >=22.6 experimental stripping or >=24).');
}

await writeFile(STORE_PATH, nextText, 'utf8');
console.log(`Updated ${STORE_PATH}`);
console.log(`  id:       ${targetId}`);
console.log(`  url:      ${imageUrl}`);
console.log(`  download: ${sizeBytes} bytes`);
console.log(`  sha256:   ${disk.sha256}`);
