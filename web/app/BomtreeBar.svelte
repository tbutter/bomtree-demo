<!--
  Bomtree demo chrome overlaid cleanly on upstream waarm64:
    - Slim header bar: link back to https://bomtree.org, collapsible cheat-sheet toggle,
      and waarm64 (MIT) attribution.
    - Soft dismissible compatibility banner for non-Chromium desktop browsers (Firefox/Safari).
    - Collapsible cheat-sheet bar with copyable commands for all 5 Bomtree Demo 1 workflows.
    - Mobile / constrained browser preview guard with the rootless CLI install one-liner.
  Zero external fonts or assets so COEP: require-corp is never violated.
-->
<script lang="ts">
  import { intro } from './areas/intro.svelte.ts';

  type CheatItem = {
    id: string;
    label: string;
    cmd: string;
  };

  const CHEAT_ITEMS: readonly CheatItem[] = [
    { id: 'tour', label: '1. Guided Tour', cmd: 'bomtree-tour' },
    { id: 'immutable', label: '2. Immutable /usr', cmd: "mount | grep ' /usr ' && touch /usr/hello" },
    { id: 'shell', label: '3. ~5 ms Dev Shell', cmd: 'cd ~/demo && bomtree run bomtree#jq -- jq --version' },
    {
      id: 'sbom',
      label: '4. DAG & SPDX SBOM',
      cmd: 'cd ~/demo && bomtree eval --tree bomtree#nginx && bomtree sbom --format spdx bomtree#nginx | head -n 40',
    },
    {
      id: 'oci',
      label: '5. OCI & Rollback',
      cmd: 'cd ~/demo && bomtree oci -o /tmp/nginx.tar --sbom spdx bomtree#nginx',
    },
    { id: 'rollback', label: 'Rollback (Gen 1)', cmd: 'bomtree rollback --with-etc 1 && reboot' },
  ];

  const CLI_INSTALL = 'curl -fsSL https://bomtree.org/install-user.sh | sh';

  type Nav = Navigator & {
    userAgentData?: { brands: { brand: string }[]; mobile?: boolean };
  };

  function detectBrowser(): { mobile: boolean; nonChromium: boolean } {
    if (typeof navigator === 'undefined') return { mobile: false, nonChromium: false };
    const nav = navigator as Nav;
    const ua = nav.userAgent ?? '';
    const mobile = nav.userAgentData?.mobile ?? /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
    const hasBrand = Array.isArray(nav.userAgentData?.brands) && nav.userAgentData.brands.length > 0;
    const chromium = hasBrand
      ? nav.userAgentData!.brands.some((b) => /Chromium|Google Chrome|Microsoft Edge|Brave/i.test(b.brand))
      : /Chrome|CriOS|Edg|Brave/i.test(ua) && !/Firefox|FxiOS/i.test(ua);
    return { mobile, nonChromium: !mobile && !chromium };
  }

  const detected = detectBrowser();
  let cheatOpen = $state(false);
  let warnDismissed = $state(false);
  let mobileBypassed = $state(false);
  let copiedId = $state<string | null>(null);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  async function copyCmd(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore clipboard errors in restricted contexts.
      }
      ta.remove();
    }
    copiedId = id;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      if (copiedId === id) copiedId = null;
    }, 1800);
  }
</script>

{#if !intro.open}
  <header class="bt-bar" aria-label="Bomtree Live Demo navigation">
    <div class="bt-left">
      <a class="bt-link bt-home" href="https://bomtree.org" rel="noopener noreferrer">
        ← bomtree.org
      </a>
      <span class="bt-sep" aria-hidden="true">|</span>
      <span class="bt-badge">Bomtree Linux Live Demo</span>
    </div>
    <div class="bt-right">
      <button
        type="button"
        class="bt-btn"
        aria-expanded={cheatOpen}
        aria-controls="bt-cheatsheet"
        onclick={() => (cheatOpen = !cheatOpen)}
      >
        {cheatOpen ? 'Hide Cheat Sheet' : 'Cheat Sheet'}
      </button>
      <a
        class="bt-link bt-credit"
        href="https://github.com/gbl08ma/waarm64"
        target="_blank"
        rel="noopener noreferrer"
      >
        Powered by waarm64 (MIT)
      </a>
    </div>
  </header>

  {#if detected.nonChromium && !warnDismissed}
    <div class="bt-warn" role="status">
      <span>Best in Chrome or Edge — running in compatibility mode.</span>
      <button type="button" class="bt-dismiss" aria-label="Dismiss browser notice" onclick={() => (warnDismissed = true)}>
        ×
      </button>
    </div>
  {/if}

  {#if cheatOpen}
    <section id="bt-cheatsheet" class="bt-sheet" aria-label="Bomtree showcase commands">
      <div class="bt-sheet-grid">
        {#each CHEAT_ITEMS as item (item.id)}
          <div class="bt-item">
            <span class="bt-item-label">{item.label}</span>
            <div class="bt-item-row">
              <code>{item.cmd}</code>
              <button
                type="button"
                class="bt-copy"
                onclick={() => copyCmd(item.id, item.cmd)}
              >
                {copiedId === item.id ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  {#if detected.mobile && !mobileBypassed}
    <div class="bt-mobile-guard" role="dialog" aria-modal="true" aria-labelledby="bt-mobile-title">
      <div class="bt-mobile-card">
        <span class="bt-badge">Bomtree Linux Live Demo</span>
        <h2 id="bt-mobile-title">Desktop browser recommended</h2>
        <p>
          This demo boots an unmodified 64-bit ARM Linux kernel with real <code>composefs</code> and
          <code>systemd-boot</code> inside WebAssembly (2 vCPUs, 1 GiB RAM). Mobile browsers may run
          out of memory.
        </p>
        <p class="bt-mobile-sub">Try Bomtree rootlessly from any Linux or macOS arm64 terminal:</p>
        <div class="bt-item-row bt-mobile-cmd">
          <code>{CLI_INSTALL}</code>
          <button type="button" class="bt-copy" onclick={() => copyCmd('mobile-cli', CLI_INSTALL)}>
            {copiedId === 'mobile-cli' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <div class="bt-mobile-actions">
          <a class="bt-primary" href="https://bomtree.org" rel="noopener noreferrer">Visit bomtree.org</a>
          <button type="button" class="bt-btn" onclick={() => (mobileBypassed = true)}>
            Continue to emulator anyway
          </button>
        </div>
        <p class="bt-mobile-credit">
          Emulator engine:
          <a class="bt-link" href="https://github.com/gbl08ma/waarm64" target="_blank" rel="noopener noreferrer">
            waarm64 (MIT)
          </a>
        </p>
      </div>
    </div>
  {/if}
{/if}

<style>
  .bt-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 6px 14px;
    background: #0b1120;
    border-bottom: 1px solid rgba(16, 185, 129, 0.28);
    color: #e2e8f0;
    font-size: 13px;
    line-height: 1.4;
    z-index: 40;
  }
  :global(body:fullscreen) .bt-bar,
  :global(body:fullscreen) .bt-warn,
  :global(body:fullscreen) .bt-sheet {
    display: none;
  }
  .bt-left,
  .bt-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .bt-link {
    color: #34d399;
    text-decoration: none;
    font-weight: 500;
  }
  .bt-link:hover {
    text-decoration: underline;
  }
  .bt-home {
    font-weight: 600;
  }
  .bt-credit {
    color: #94a3b8;
    font-size: 12px;
  }
  .bt-sep {
    color: #475569;
  }
  .bt-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(16, 185, 129, 0.14);
    border: 1px solid rgba(16, 185, 129, 0.34);
    color: #6ee7b7;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
  .bt-btn {
    appearance: none;
    padding: 3px 10px;
    border-radius: 6px;
    border: 1px solid rgba(148, 163, 184, 0.28);
    background: #162033;
    color: #e2e8f0;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
  }
  .bt-btn:hover {
    background: #1e293b;
    border-color: rgba(52, 211, 153, 0.5);
  }
  .bt-warn {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 14px;
    background: #2a2312;
    border-bottom: 1px solid #5c4b1d;
    color: #f3d98b;
    font-size: 12.5px;
    z-index: 39;
  }
  .bt-dismiss {
    appearance: none;
    background: transparent;
    border: 0;
    color: #f3d98b;
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
    padding: 0 4px;
  }
  .bt-sheet {
    padding: 10px 14px 12px;
    background: #0f172a;
    border-bottom: 1px solid rgba(148, 163, 184, 0.2);
    color: #e2e8f0;
    z-index: 38;
  }
  .bt-sheet-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 8px;
  }
  .bt-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 10px;
    border-radius: 6px;
    background: #070b14;
    border: 1px solid rgba(148, 163, 184, 0.16);
  }
  .bt-item-label {
    font-size: 11px;
    font-weight: 600;
    color: #94a3b8;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .bt-item-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .bt-item-row code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    color: #6ee7b7;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bt-copy {
    flex: none;
    appearance: none;
    padding: 2px 8px;
    border-radius: 5px;
    border: 1px solid rgba(52, 211, 153, 0.35);
    background: rgba(16, 185, 129, 0.12);
    color: #6ee7b7;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }
  .bt-copy:hover {
    background: rgba(16, 185, 129, 0.22);
  }
  .bt-mobile-guard {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(7, 11, 20, 0.96);
    color: #e2e8f0;
  }
  .bt-mobile-card {
    width: 100%;
    max-width: 440px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 24px;
    border-radius: 12px;
    background: #111827;
    border: 1px solid rgba(148, 163, 184, 0.22);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
  }
  .bt-mobile-card h2 {
    margin: 0;
    font-size: 20px;
    color: #f8fafc;
  }
  .bt-mobile-card p {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    color: #cbd5e1;
  }
  .bt-mobile-card code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12.5px;
    color: #6ee7b7;
  }
  .bt-mobile-sub {
    font-size: 13px;
    color: #94a3b8;
  }
  .bt-mobile-cmd {
    padding: 10px 12px;
    border-radius: 8px;
    background: #070b14;
    border: 1px solid rgba(148, 163, 184, 0.2);
  }
  .bt-mobile-cmd code {
    white-space: normal;
    word-break: break-all;
  }
  .bt-mobile-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 4px;
  }
  .bt-primary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 10px 16px;
    border-radius: 8px;
    background: #10b981;
    color: #042016;
    font-weight: 600;
    font-size: 14px;
    text-decoration: none;
  }
  .bt-mobile-credit {
    font-size: 12px;
    color: #94a3b8;
    text-align: center;
  }
</style>
