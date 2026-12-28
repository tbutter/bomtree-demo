// Build the static bundle for https://demo.bomtree.org into target/dist/ without
// upstream's unused intro mini-VM (avoids Alpine pin drift) or optional Venus renderer.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OUT, writeDist } from '../tools/dist.ts';
import { agentStale, firmwareStale, rustEnv, WASM, wasmCurrent, wasmInputs } from '../tools/start.ts';
import { prepareTailnetClient } from '../tools/tailscale.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const env = rustEnv();

function runStep(label: string, cmd: string, args: string[]) {
  console.log(`[build-demo-dist] ${label}...`);
  const r = spawnSync(cmd, args, { cwd: ROOT, env, stdio: 'inherit' });
  if (r.status !== 0) {
    throw new Error(`${label} failed (exit ${r.status ?? r.signal})`);
  }
}

if (!wasmCurrent(ROOT)) {
  const inputs = wasmInputs(ROOT);
  runStep('Building waarm64_core.wasm', 'bash', ['scripts/build-wasm.sh']);
  if (!existsSync(WASM)) {
    throw new Error(`Expected ${WASM} after build-wasm.sh`);
  }
  writeFileSync(WASM + '.inputs', inputs + '\n');
}

prepareTailnetClient(ROOT, env);

if (firmwareStale(ROOT)) {
  runStep('Building EDK2 UEFI firmware (QEMU_EFI.fd)', 'bash', ['images/build.sh', 'edk2']);
  const stale = firmwareStale(ROOT);
  if (stale) throw new Error(`EDK2 firmware still stale after build: ${stale}`);
}

if (agentStale(ROOT)) {
  runStep('Building guest agent (waarm64-agent.gz)', 'bash', ['images/build.sh', 'agent']);
  const stale = agentStale(ROOT);
  if (stale) throw new Error(`Guest agent still stale after build: ${stale}`);
}

const files = await writeDist(OUT, { vulkan: false, hostAgent: false, intro: false });
const bytes = files.reduce((n, f) => n + statSync(join(OUT, f)).size, 0);
console.log(`[build-demo-dist] Wrote ${files.length} files (${(bytes / 2 ** 20).toFixed(1)} MiB) to ${OUT}.`);
