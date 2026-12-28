<!--
  Bomtree demo chrome overlaid cleanly on upstream waarm64:
    - Slim header bar: link back to https://bomtree.org, collapsible cheat-sheet toggle,
      and waarm64 (MIT) attribution.
    - Soft dismissible compatibility banner for non-Chromium desktop browsers.
    - Collapsible cheat-sheet bar with copyable commands for Bomtree Demo 1 workflows.
    - Mobile browser preview guard with the rootless CLI install one-liner.
  Zero external fonts or assets so COEP: require-corp is never violated.
-->
<script lang="ts">
  import { intro } from './areas/intro.svelte.ts';
  import { t } from '../i18n.ts';
  import T from './T.svelte';
  import './theme/bomtree.css';

  const CHEAT_ITEMS = [
    ['tour', 'toolbar:BomtreeBar.item.tour', 'bomtree-tour'],
    ['immutable', 'toolbar:BomtreeBar.item.immutable', "mount | grep ' /usr ' && touch /usr/hello"],
    ['shell', 'toolbar:BomtreeBar.item.shell', 'cd ~/demo && bomtree run bomtree#jq -- jq --version'],
    [
      'sbom',
      'toolbar:BomtreeBar.item.sbom',
      'cd ~/demo && bomtree eval --tree bomtree#nginx && bomtree sbom --format spdx bomtree#nginx | head -n 40',
    ],
    ['oci', 'toolbar:BomtreeBar.item.oci', 'cd ~/demo && bomtree oci -o /tmp/nginx.tar --sbom spdx bomtree#nginx'],
    ['rollback', 'toolbar:BomtreeBar.item.rollback', 'bomtree rollback --with-etc 1 && reboot'],
  ] as const;

  const CLI_INSTALL = 'curl -fsSL https://bomtree.org/install-user.sh | sh';

  type Nav = Navigator & {
    userAgentData?: { brands: { brand: string }[]; mobile?: boolean };
  };

  function detectBrowser(): { mobile: boolean; nonChromium: boolean } {
    if (typeof navigator === 'undefined') return { mobile: false, nonChromium: false };
    const nav = navigator as Nav;
    const ua = nav.userAgent;
    const mobile = nav.userAgentData?.mobile ?? /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
    const brands = nav.userAgentData?.brands;
    const chromium =
      brands && brands.length > 0
        ? brands.some((b) => /Chromium|Google Chrome|Microsoft Edge|Brave/i.test(b.brand))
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
      return;
    }
    copiedId = id;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      if (copiedId === id) copiedId = null;
    }, 1800);
  }
</script>

{#if !intro.open}
  <header class="bt-bar" aria-label={t('toolbar:BomtreeBar.nav')}>
    <div class="bt-row">
      <a class="bt-link bt-home" href="https://bomtree.org" rel="noopener noreferrer">{t('toolbar:BomtreeBar.home')}</a>
      <span class="bt-sep" aria-hidden="true">|</span>
      <span class="bt-badge">{t('toolbar:BomtreeBar.badge')}</span>
    </div>
    <div class="bt-row">
      <button
        type="button"
        class="bt-btn"
        aria-expanded={cheatOpen}
        aria-controls="bt-cheatsheet"
        onclick={() => (cheatOpen = !cheatOpen)}
      >
        {cheatOpen ? t('toolbar:BomtreeBar.cheatHide') : t('toolbar:BomtreeBar.cheatShow')}
      </button>
      <a class="bt-link bt-credit" href="https://github.com/gbl08ma/waarm64" target="_blank" rel="noopener noreferrer">
        {t('toolbar:BomtreeBar.credit')}
      </a>
    </div>
  </header>

  {#if detected.nonChromium && !warnDismissed}
    <div class="bt-warn" role="status">
      <span>{t('toolbar:BomtreeBar.warn')}</span>
      <button
        type="button"
        class="bt-dismiss"
        aria-label={t('toolbar:BomtreeBar.dismiss')}
        onclick={() => (warnDismissed = true)}
      >
        ×
      </button>
    </div>
  {/if}

  {#if cheatOpen}
    <section id="bt-cheatsheet" class="bt-sheet" aria-label={t('toolbar:BomtreeBar.sheet')}>
      <div class="bt-grid">
        {#each CHEAT_ITEMS as [id, labelKey, cmd] (id)}
          <div class="bt-item">
            <span class="bt-label">{t(labelKey)}</span>
            <div class="bt-item-row">
              <code>{cmd}</code>
              <button type="button" class="bt-copy" onclick={() => copyCmd(id, cmd)}>
                {copiedId === id ? t('toolbar:BomtreeBar.copied') : t('toolbar:BomtreeBar.copy')}
              </button>
            </div>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  {#if detected.mobile && !mobileBypassed}
    <div class="bt-guard" role="dialog" aria-modal="true" aria-labelledby="bt-mobile-title">
      <div class="bt-card">
        <span class="bt-badge">{t('toolbar:BomtreeBar.badge')}</span>
        <h2 id="bt-mobile-title">{t('toolbar:BomtreeBar.mobileTitle')}</h2>
        <p><T k="toolbar:BomtreeBar.mobileBody" /></p>
        <p class="bt-sub">{t('toolbar:BomtreeBar.mobileSub')}</p>
        <div class="bt-item-row bt-cmd">
          <code>{CLI_INSTALL}</code>
          <button type="button" class="bt-copy" onclick={() => copyCmd('mobile-cli', CLI_INSTALL)}>
            {copiedId === 'mobile-cli' ? t('toolbar:BomtreeBar.copied') : t('toolbar:BomtreeBar.copy')}
          </button>
        </div>
        <div class="bt-actions">
          <a class="bt-primary" href="https://bomtree.org" rel="noopener noreferrer">{t('toolbar:BomtreeBar.visit')}</a>
          <button type="button" class="bt-btn" onclick={() => (mobileBypassed = true)}>
            {t('toolbar:BomtreeBar.continue')}
          </button>
        </div>
        <p class="bt-credit-line">
          <T k="toolbar:BomtreeBar.engine">
            {#snippet link(text: string)}
              <a class="bt-link" href="https://github.com/gbl08ma/waarm64" target="_blank" rel="noopener noreferrer">
                {text}
              </a>
            {/snippet}
          </T>
        </p>
      </div>
    </div>
  {/if}
{/if}
