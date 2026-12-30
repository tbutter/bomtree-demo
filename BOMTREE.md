# Bomtree Live Browser Demo (`demo.bomtree.org`)

This repository (`tbutter/bomtree-demo`) is a thin fork of [`gbl08ma/waarm64`](https://github.com/gbl08ma/waarm64) (MIT) configured to boot **Bomtree Linux (`aarch64`)** directly in the browser with zero server compute.

Upstream `README.md` and `LICENSE` are intentionally preserved unmodified.

## What Changed Over Upstream `waarm64`

To keep merges from `upstream/main` (`gbl08ma/waarm64`) minimal, customizations are concentrated in:

- `web/app/public/store.json` — `waarm64-store` v1 catalog defining **Demo 1 (`bomtree-os`)** (plus **`bomtree-os-systemd`** once `manifest-systemd.json` is published, and **`bomtree-os-desktop`** with `2 vCPUs`, `1.5 GiB RAM`, `display: "3d"` once `manifest-desktop.json` is published): cold EDK2 UEFI boot (no snapshot ABI coupling), pointing at `https://disks.demo.bomtree.org/...`.
- `web/app/demo-store.ts` — points `OUR_STORE` to the demo origin's `/store.json` (falling back to `https://demo.bomtree.org/store.json`).
- `web/app/areas/page-window.ts` — lands first-time visitors directly on the `bomtree-os` demo picker instead of the upstream `IntroPage` (`#intro` remains accessible directly).
- `web/app/BomtreeBar.svelte` (mounted in `web/app/App.svelte`) — slim navigation bar (`← bomtree.org`, collapsible cheat-sheet with copyable commands, `Powered by waarm64 (MIT)`), soft dismissible Firefox/Safari compatibility banner, and mobile preview guard with the rootless CLI install one-liner. Zero external assets/fonts so `COEP: require-corp` is never violated.
- `web/app/index.html` & `vite.config.ts` — metadata and `og:url` updated to `https://demo.bomtree.org/`.
- `web/messages/en/machines.json` — `DemosPage.intro` and `DemoStart.about` updated to describe cold UEFI boot for Bomtree Linux.
- `deploy/disks/_headers` & `deploy/disks/demos.json` — R2 CORS/CORP/Range/immutable-cache rules for `disks.demo.bomtree.org` and source entries for `bomtree-os`, `bomtree-os-systemd`, and `bomtree-os-desktop`.
- `scripts/update-demo-image.mjs` — updates (or upserts with `--id` / `manifest.init` / `manifest.desktop`) `web/app/public/store.json` from `manifest.json` / `manifest-systemd.json` / `manifest-desktop.json` emitted by `bomtree/bomtree-system`'s `setup/build-demo-image.sh` (supports `--optional` to skip HTTP 404).

## Deployment

### 1. Cloudflare Workers with Static Assets (`https://demo.bomtree.org`)
`waarm64` requires `SharedArrayBuffer`, which requires cross-origin isolation headers served natively via `web/app/public/_headers` (copied into `target/dist/_headers`):

```http
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

Cloudflare's default build image does not ship Podman or the pinned Rust nightly needed to build EDK2, the Wasm core, and the guest agent. Instead, `.github/workflows/deploy-pages.yml` builds `target/dist` on `ubuntu-24.04-arm` via `scripts/build-demo-dist.ts` (skipping upstream's unused `intro` mini-VM and optional Venus renderer) and deploys to a **Worker with Static Assets** (`deploy/site/wrangler.jsonc`):

1. In the **Cloudflare Dashboard**, create a Worker with Static Assets named **`bomtree-demo`**.
2. Open **bomtree-demo → Domains → + Add Domain** and enter **`demo.bomtree.org`**.
3. Add these repository secrets in `tbutter/bomtree-demo` (`Settings → Secrets and variables → Actions`):
   - `CLOUDFLARE_API_TOKEN` — Cloudflare API token with **Account → Workers Scripts → Edit** permission
   - `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare Account ID
4. Push to `main` (or trigger **Actions → Deploy Demo → Run workflow**; enable `sync_manifest` to pull the latest `https://disks.demo.bomtree.org/manifest.json` and optional `manifest-systemd.json` / `manifest-desktop.json` during the build).

### 2. Cloudflare R2 Bucket (`https://disks.demo.bomtree.org`)
Create a dedicated R2 bucket isolated from `cache.bomtree.org` with custom domain `disks.demo.bomtree.org` and CORS allowing `https://demo.bomtree.org` (`GET`, `HEAD`, headers `Range`, expose `Content-Length`, `Content-Range`, `Accept-Ranges`, `ETag`), plus `Cross-Origin-Resource-Policy: cross-origin` (see `deploy/disks/_headers`).

Configure these secrets/variables in `bomtree/bomtree-system` for `.github/workflows/demo-image.yml`:
- Secrets: `BOMTREE_DEMO_R2_ACCESS_KEY_ID`, `BOMTREE_DEMO_R2_SECRET_ACCESS_KEY`
- Variables: `BOMTREE_DEMO_R2_ENDPOINT`, `BOMTREE_DEMO_R2_BUCKET`

### 3. Updating the Hosted Demo Image
After `demo-image.yml` publishes a new `bomtree-os-<ver>-<sha8>.qcow2` / `manifest.json`, `bomtree-os-systemd-<ver>-<sha8>.qcow2` / `manifest-systemd.json`, or `bomtree-os-desktop-<ver>-<sha8>.qcow2` / `manifest-desktop.json`:

```sh
node scripts/update-demo-image.mjs https://disks.demo.bomtree.org/manifest.json
node scripts/update-demo-image.mjs --optional https://disks.demo.bomtree.org/manifest-systemd.json
node scripts/update-demo-image.mjs --optional https://disks.demo.bomtree.org/manifest-desktop.json
```

## Syncing Upstream `waarm64`

```sh
git fetch upstream
git merge upstream/main
```
