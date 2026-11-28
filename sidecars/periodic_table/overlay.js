/**
 * Shadow DOM Periodic Table overlay builder for Antigravity Desktop.
 * Zero-dependency ESM exporting `buildOverlayScript(elementsBundleCode, bindingName)`.
 */

/**
 * Strips top-level ESM `export` keywords so `elements.js` can be embedded
 * directly inside an injected browser IIFE without module syntax errors.
 *
 * @param {string} code
 * @returns {string}
 */
function sanitizeElementsBundle(code) {
  return String(code || '')
    .replace(/(^|;)\s*export\s+(?=(?:const|let|var|function|class|async\s+function)\b)/gm, '$1')
    .replace(/(^|;)\s*export\s*\{[^}]*\}\s*;?/gm, '$1');
}

/**
 * Builds an idempotent browser IIFE string that injects the Periodic Table
 * modal Shadow DOM overlay and integrates with Antigravity's model selector.
 *
 * @param {string} elementsBundleCode
 * @param {string} [bindingName='__geminiPeriodicCall']
 * @returns {string}
 */
export function buildOverlayScript(elementsBundleCode, bindingName = '__geminiPeriodicCall') {
  const safeElementsCode = sanitizeElementsBundle(elementsBundleCode);
  const serializedBindingName = JSON.stringify(String(bindingName || '__geminiPeriodicCall'));

  return `(() => {
  'use strict';

  try {
    if (typeof window.__geminiPeriodicDispose === 'function') {
      window.__geminiPeriodicDispose();
    }
  } catch (_) {}

  ${safeElementsCode}

  const PT_BINDING_NAME = ${serializedBindingName};
  const PT_HOST_ATTR = 'data-gemini-periodic-overlay';
  const PT_HIDE_STYLE_ATTR = 'data-gemini-periodic-hide';
  const PT_PROBE_HIDE_ATTR = 'data-gemini-periodic-probe-hide';
  const PT_MENU_ITEM_SELECTOR = '[role="menuitem"], [role="option"], [role="menuitemradio"]';
  const PT_MENU_CONTAINER_SELECTOR = [
    '[role="menu"]',
    '[role="listbox"]',
    '[data-radix-popper-content-wrapper]',
    '[data-radix-portal]',
    '[data-radix-menu-content]',
    '[data-floating-ui-portal]',
    '[data-headlessui-portal]',
    '[data-base-ui-portal]',
    '[data-slot="popover-content"]',
    '[data-slot="dropdown-menu-content"]',
    '[data-slot="select-content"]',
    '[' + PT_PROBE_HIDE_ATTR + '="1"]',
  ].join(', ');

  const elementBySymbol = new Map();
  for (const el of (Array.isArray(ELEMENTS) ? ELEMENTS : [])) {
    if (el && el.symbol) {
      elementBySymbol.set(el.symbol, el);
    }
  }

  let disposed = false;
  let modalOpen = false;
  let bypassNativeOnce = false;
  let lastTriggerEl = null;
  let hideMenuStyleDepth = 0;
  let hideMenuObserver = null;
  const hiddenProbeNodes = new Set();
  let reqSeq = 0;
  const pendingRequests = new Map();

  let cachedCatalog = [];
  let cachedGrouped = { bySymbol: {}, otherModels: [], menuActions: [], activeLabel: null };
  let cachedQuota = null;
  let usageViewOpen = false;
  let reactOptByLabel = new Map();

  // Focus state inside the open modal
  let lockedTarget = null; // { kind: 'element', symbol } | { kind: 'other', baseName }
  let lockedByUser = false;
  let hoveredTarget = null;

  let host = null;
  let shadow = null;
  let els = null;
  let themeObserver = null;
  let themeMediaQuery = null;

  const LANG_STORAGE_KEY = 'geminiPeriodic:lang:v1';

  function detectInitialLang() {
    try {
      const saved = window.localStorage ? window.localStorage.getItem(LANG_STORAGE_KEY) : null;
      if (saved && Array.isArray(SUPPORTED_LANGS) && SUPPORTED_LANGS.includes(saved)) {
        return saved;
      }
    } catch (_) {}
    const docLang = document.documentElement ? document.documentElement.getAttribute('lang') : '';
    const navLang = typeof navigator !== 'undefined' ? (navigator.language || '') : '';
    const candidate = docLang || navLang || 'zh-CN';
    return typeof normalizeLang === 'function' ? normalizeLang(candidate) : 'zh-CN';
  }

  let currentLang = detectInitialLang();

  function uiText() {
    return typeof getUiStrings === 'function'
      ? getUiStrings(currentLang)
      : {
          langLabel: '简中',
          langSwitchTitle: 'Switch language',
          nativeMenu: '原生菜单',
          close: 'Close',
          quotaLeft: (pct) => \`剩余 \${pct}%\`,
          activeNow: '当前使用',
          useModel: '使用此模型',
          tiersCount: (n) => \`\${n} 档强度\`,
          fixedTier: '固定档位',
          externalFallbackDesc: 'Antigravity external model.'
        };
  }

  function cycleLang() {
    const langs = Array.isArray(SUPPORTED_LANGS) && SUPPORTED_LANGS.length > 0
      ? SUPPORTED_LANGS
      : ['zh-CN', 'zh-TW', 'en', 'ja'];
    const idx = langs.indexOf(currentLang);
    currentLang = langs[(idx + 1) % langs.length];
    try {
      if (window.localStorage) window.localStorage.setItem(LANG_STORAGE_KEY, currentLang);
    } catch (_) {}
    applyHeaderLang();
    renderOtherBar();
    renderBanner();
    renderUsageView();
  }

  function applyHeaderLang() {
    if (!els) return;
    const t = uiText();
    if (els.titleEl) {
      els.titleEl.textContent = usageViewOpen ? t.usageTitle : 'Elemental Picker';
    }
    if (els.langBtn) {
      els.langBtn.textContent = t.langLabel;
      els.langBtn.title = t.langSwitchTitle;
      els.langBtn.setAttribute('aria-label', t.langSwitchTitle);
    }
    if (els.nativeBtn) {
      els.nativeBtn.textContent = t.nativeMenu;
    }
    if (els.closeBtn) {
      els.closeBtn.setAttribute('aria-label', t.close);
    }
    renderUsageButton();
  }

  function getUsageTone(pct) {
    if (pct <= 15) return 'critical';
    if (pct <= 40) return 'low';
    return 'healthy';
  }

  function findNativeUsageAction() {
    const actions = (cachedGrouped && Array.isArray(cachedGrouped.menuActions)) ? cachedGrouped.menuActions : [];
    return actions.find((a) => /usage|quota|用量|配额/i.test(a.label)) || null;
  }

  function renderUsageButton() {
    if (!els || !els.usageBtn) return;
    const t = uiText();
    const btn = els.usageBtn;
    btn.textContent = '';
    btn.classList.toggle('is-active', usageViewOpen);

    if (usageViewOpen) {
      btn.textContent = '← ' + t.backToTable;
      return;
    }

    const groups = (cachedQuota && cachedQuota.ok && Array.isArray(cachedQuota.groups))
      ? cachedQuota.groups.filter((g) => typeof g.remainingFraction === 'number')
      : [];

    if (groups.length > 0) {
      let minPct = 100;
      for (const g of groups) {
        const p = Math.max(0, Math.min(100, Math.round(g.remainingFraction * 100)));
        if (p < minPct) minPct = p;
      }
      const dot = document.createElement('span');
      dot.className = 'pt-usage-dot is-' + getUsageTone(minPct);
      const label = document.createElement('span');
      label.textContent = \`\${minPct}% \${t.usageBtn}\`;
      btn.append(dot, label);
    } else {
      btn.textContent = t.usageBtn;
    }
  }

  function setUsageViewOpen(nextOpen) {
    usageViewOpen = Boolean(nextOpen);
    if (!els) return;
    if (usageViewOpen) {
      els.tableView.setAttribute('hidden', '');
      els.usageView.removeAttribute('hidden');
      requestQuota();
      renderUsageView();
    } else {
      els.usageView.setAttribute('hidden', '');
      els.tableView.removeAttribute('hidden');
    }
    applyHeaderLang();
  }

  function renderUsageView() {
    if (!els || !els.usageView) return;
    const t = uiText();
    const container = els.usageView;
    container.textContent = '';

    const sub = document.createElement('div');
    sub.className = 'pt-usage-sub';
    sub.textContent = t.usageSubtitle;
    container.appendChild(sub);

    const groups = (cachedQuota && cachedQuota.ok && Array.isArray(cachedQuota.groups))
      ? cachedQuota.groups
      : [];

    if (groups.length > 0) {
      const cards = document.createElement('div');
      cards.className = 'pt-usage-grid';

      for (const g of groups) {
        const card = document.createElement('div');
        card.className = 'pt-usage-card';

        const primaryFrac = typeof g.remainingFraction === 'number'
          ? g.remainingFraction
          : (typeof g.fiveFraction === 'number' ? g.fiveFraction : g.weeklyFraction);
        const primaryPct = typeof primaryFrac === 'number'
          ? Math.max(0, Math.min(100, Math.round(primaryFrac * 100)))
          : null;
        const tone = primaryPct !== null ? getUsageTone(primaryPct) : 'healthy';

        const top = document.createElement('div');
        top.className = 'pt-usage-card-top';

        const nameWrap = document.createElement('div');
        nameWrap.className = 'pt-usage-card-name';
        const dot = document.createElement('span');
        dot.className = 'pt-usage-dot is-' + tone;
        const nameText = document.createElement('span');
        nameText.textContent = g.name || 'Model Pool';
        nameWrap.append(dot, nameText);

        const pctText = document.createElement('span');
        pctText.className = 'pt-usage-pct is-' + tone;
        pctText.textContent = primaryPct !== null ? \`\${primaryPct}%\` : '—';

        top.append(nameWrap, pctText);
        card.appendChild(top);

        const meters = document.createElement('div');
        meters.className = 'pt-usage-meters';

        const appendMeter = (labelStr, frac, resetSec) => {
          if (typeof frac !== 'number' || !Number.isFinite(frac)) return;
          const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
          const row = document.createElement('div');
          row.className = 'pt-usage-meter';

          const meta = document.createElement('div');
          meta.className = 'pt-usage-meter-meta';
          const left = document.createElement('span');
          left.textContent = labelStr;
          const right = document.createElement('span');
          const dur = typeof formatResetDuration === 'function' ? formatResetDuration(resetSec, currentLang) : '';
          right.textContent = dur ? \`\${pct}% · \${t.resetsIn(dur)}\` : \`\${pct}%\`;
          meta.append(left, right);

          const track = document.createElement('div');
          track.className = 'pt-usage-track';
          const fill = document.createElement('div');
          fill.className = 'pt-usage-fill is-' + getUsageTone(pct);
          fill.style.width = \`\${pct}%\`;
          track.appendChild(fill);

          row.append(meta, track);
          meters.appendChild(row);
        };

        if (typeof g.fiveFraction === 'number') {
          appendMeter(t.fiveHourQuota, g.fiveFraction, g.fiveResetSeconds ?? g.resetTimeSeconds);
        }
        if (typeof g.weeklyFraction === 'number') {
          appendMeter(t.weeklyQuota, g.weeklyFraction, g.weeklyResetSeconds ?? (typeof g.fiveFraction === 'number' ? null : g.resetTimeSeconds));
        }
        if (typeof g.fiveFraction !== 'number' && typeof g.weeklyFraction !== 'number' && typeof g.remainingFraction === 'number') {
          appendMeter(t.fiveHourQuota, g.remainingFraction, g.resetTimeSeconds);
        }

        card.appendChild(meters);

        if (Array.isArray(g.models) && g.models.length > 0) {
          const chips = document.createElement('div');
          chips.className = 'pt-usage-models';
          for (const m of g.models) {
            const chip = document.createElement('span');
            chip.className = 'pt-usage-model-chip';
            chip.textContent = m;
            chips.appendChild(chip);
          }
          card.appendChild(chips);
        }

        cards.appendChild(card);
      }
      container.appendChild(cards);
    } else {
      const empty = document.createElement('div');
      empty.className = 'pt-usage-empty';
      const emptyTitle = document.createElement('div');
      emptyTitle.className = 'pt-usage-empty-title';
      emptyTitle.textContent = t.usageUnavailable;
      const emptyHint = document.createElement('div');
      emptyHint.className = 'pt-usage-empty-hint';
      emptyHint.textContent = t.usageHint;
      empty.append(emptyTitle, emptyHint);
      container.appendChild(empty);
    }

    const footer = document.createElement('div');
    footer.className = 'pt-usage-footer';

    const refreshBtn = document.createElement('button');
    refreshBtn.type = 'button';
    refreshBtn.className = 'pt-tier-btn';
    refreshBtn.textContent = t.refreshQuota;
    refreshBtn.addEventListener('click', () => {
      requestQuota();
    });
    footer.appendChild(refreshBtn);

    const nativeUsageAction = findNativeUsageAction();
    const officialBtn = document.createElement('button');
    officialBtn.type = 'button';
    officialBtn.className = 'pt-tier-btn is-selected';
    officialBtn.textContent = t.openNativeUsage;
    officialBtn.addEventListener('click', async () => {
      closeModal();
      const targetLabel = (nativeUsageAction && nativeUsageAction.label) || 'View Usage';
      const clicked = await selectModelInHost(targetLabel);
      if (!clicked && !disposed) {
        setTimeout(() => {
          if (!disposed) openNativeMenu();
        }, 0);
      }
    });
    footer.appendChild(officialBtn);

    container.appendChild(footer);
  }

  function parseCssRgb(colorStr) {
    const match = String(colorStr || '').match(/rgba?\\(\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)\\s*,\\s*(\\d+(?:\\.\\d+)?)(?:\\s*,\\s*(\\d*(?:\\.\\d+)?))?\\s*\\)/i);
    if (!match) return null;
    const r = Number(match[1]);
    const g = Number(match[2]);
    const b = Number(match[3]);
    const a = match[4] !== undefined && match[4] !== '' ? Number(match[4]) : 1;
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || !Number.isFinite(a)) {
      return null;
    }
    return { r, g, b, a };
  }

  function detectThemeFromElement(node) {
    if (!node) return null;
    const explicit = (
      node.getAttribute('data-theme') ||
      node.getAttribute('data-color-scheme') ||
      node.getAttribute('data-color-mode') ||
      ''
    ).toLowerCase();
    if (explicit.includes('light')) return 'light';
    if (explicit.includes('dark')) return 'dark';

    const cls = typeof node.className === 'string' ? node.className.toLowerCase() : '';
    if (/(?:^|\\s)(?:vscode-light|theme-light|light-theme|light)(?:$|\\s)/.test(cls)) return 'light';
    if (/(?:^|\\s)(?:vscode-dark|theme-dark|dark-theme|dark)(?:$|\\s)/.test(cls)) return 'dark';
    return null;
  }

  function detectHostTheme() {
    try {
      const fromHtml = detectThemeFromElement(document.documentElement);
      if (fromHtml) return fromHtml;
      const fromBody = detectThemeFromElement(document.body);
      if (fromBody) return fromBody;

      for (const node of [document.body, document.documentElement]) {
        if (!node || typeof window.getComputedStyle !== 'function') continue;
        const rgb = parseCssRgb(window.getComputedStyle(node).backgroundColor);
        if (rgb && rgb.a > 0.1) {
          const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
          return lum > 0.55 ? 'light' : 'dark';
        }
      }

      if (typeof window.matchMedia === 'function') {
        return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      }
    } catch (_) {}
    return 'dark';
  }

  function syncHostTheme() {
    if (!els || !els.backdrop) return;
    els.backdrop.setAttribute('data-theme', detectHostTheme());
  }

  function onThemeMediaChange() {
    if (!disposed && modalOpen) {
      syncHostTheme();
    }
  }

  function normalizeText(value) {
    return String(value || '').replace(/\\s+/g, ' ').trim();
  }

  function findTriggerButton() {
    if (lastTriggerEl && lastTriggerEl.isConnected) {
      return lastTriggerEl;
    }
    const byTestId = document.querySelector('[data-testid="model-selector-trigger"]');
    if (byTestId) return byTestId;
    const candidates = document.querySelectorAll('button, [role="button"]');
    for (const btn of candidates) {
      const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
      if (aria.includes('model')) return btn;
    }
    return null;
  }

  function getEventPathNodes(event) {
    if (event && typeof event.composedPath === 'function') {
      const path = event.composedPath();
      if (Array.isArray(path) && path.length > 0) return path;
    }
    const nodes = [];
    let cur = event && event.target;
    while (cur) {
      nodes.push(cur);
      cur = cur.parentNode || cur.host || null;
    }
    return nodes;
  }

  function findTriggerFromEvent(event) {
    const nodes = getEventPathNodes(event);
    for (const node of nodes) {
      if (
        node &&
        node.nodeType === 1 &&
        typeof node.getAttribute === 'function' &&
        node.getAttribute('data-testid') === 'model-selector-trigger'
      ) {
        return node;
      }
    }
    if (!document.querySelector('[data-testid="model-selector-trigger"]')) {
      for (const node of nodes) {
        if (
          node &&
          node.nodeType === 1 &&
          typeof node.matches === 'function' &&
          node.matches('button, [role="button"]')
        ) {
          const aria = (node.getAttribute('aria-label') || '').toLowerCase();
          if (aria.includes('model')) return node;
        }
      }
    }
    return null;
  }

  function isEventInsideOverlay(event) {
    if (!host) return false;
    const target = event.target;
    if (target === host || (target instanceof Node && host.contains(target))) {
      return true;
    }
    if (typeof event.composedPath === 'function') {
      const path = event.composedPath();
      if (path.includes(host)) return true;
    }
    return false;
  }

  function injectHideMenuStyle() {
    removeHideMenuStyle();
    const style = document.createElement('style');
    style.setAttribute(PT_HIDE_STYLE_ATTR, '1');
    const hideProps = \`
      opacity: 0 !important;
      clip-path: inset(50%) !important;
      pointer-events: none !important;
      transition: none !important;
      animation: none !important;
    \`;
    style.textContent = \`
      \${PT_MENU_CONTAINER_SELECTOR} { \${hideProps} }
      [popover]:popover-open { \${hideProps} }
      [role="dialog"]:not([\${PT_HOST_ATTR}]):has(\${PT_MENU_ITEM_SELECTOR}) { \${hideProps} }
    \`;
    (document.head || document.documentElement).appendChild(style);
  }

  function removeHideMenuStyle() {
    const existing = document.querySelectorAll(\`style[\${PT_HIDE_STYLE_ATTR}="1"]\`);
    for (const node of existing) {
      node.remove();
    }
  }

  function clearHiddenProbeNodes() {
    for (const node of hiddenProbeNodes) {
      try {
        node.removeAttribute(PT_PROBE_HIDE_ATTR);
      } catch (_) {}
    }
    hiddenProbeNodes.clear();
  }

  function acquireHideMenuStyle() {
    hideMenuStyleDepth += 1;
    if (hideMenuStyleDepth === 1) {
      injectHideMenuStyle();
      if (typeof MutationObserver === 'function' && document.body) {
        try {
          hideMenuObserver = new MutationObserver((mutations) => {
            for (const m of mutations) {
              for (const node of m.addedNodes) {
                if (
                  node &&
                  node.nodeType === 1 &&
                  node !== host &&
                  typeof node.hasAttribute === 'function' &&
                  !node.hasAttribute(PT_HOST_ATTR)
                ) {
                  node.setAttribute(PT_PROBE_HIDE_ATTR, '1');
                  hiddenProbeNodes.add(node);
                }
              }
            }
          });
          hideMenuObserver.observe(document.body, { childList: true });
        } catch (_) {}
      }
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      hideMenuStyleDepth = Math.max(0, hideMenuStyleDepth - 1);
      if (hideMenuStyleDepth === 0) {
        if (hideMenuObserver) {
          try { hideMenuObserver.disconnect(); } catch (_) {}
          hideMenuObserver = null;
        }
        clearHiddenProbeNodes();
        removeHideMenuStyle();
      }
    };
  }

  function scrapeMenuItem(node, index) {
    const rawText = (node.innerText || node.textContent || '').trim();
    const lines = rawText
      .split(/\\r?\\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const label = lines[0] || normalizeText(node.getAttribute('aria-label') || '');
    const description = lines.slice(1).join(' ');
    const ariaChecked = node.getAttribute('aria-checked');
    const ariaSelected = node.getAttribute('aria-selected');
    const dataState = node.getAttribute('data-state');
    const ariaCurrent = node.getAttribute('aria-current');
    const selected =
      ariaChecked === 'true' ||
      ariaSelected === 'true' ||
      dataState === 'checked' ||
      ariaCurrent === 'true' ||
      Boolean(node.querySelector('[data-state="checked"], svg[data-checked="true"]'));
    const disabled =
      node.hasAttribute('disabled') ||
      node.getAttribute('aria-disabled') === 'true' ||
      node.hasAttribute('data-disabled');
    return {
      label,
      description,
      selected,
      disabled,
      index,
      _node: node,
    };
  }

  function queryMenuItems() {
    const nodes = Array.from(document.querySelectorAll(PT_MENU_ITEM_SELECTOR));
    return nodes.filter((node) => {
      if (host && host.contains(node)) return false;
      const text = normalizeText(node.innerText || node.textContent || node.getAttribute('aria-label') || '');
      return Boolean(text);
    });
  }

  function waitForMenuItems(timeoutMs = 250) {
    return new Promise((resolve) => {
      const start = performance.now();
      function check() {
        if (disposed) {
          resolve([]);
          return;
        }
        const nodes = queryMenuItems();
        if (nodes.length > 0) {
          resolve(nodes);
          return;
        }
        if (performance.now() - start >= timeoutMs) {
          resolve([]);
          return;
        }
        requestAnimationFrame(check);
      }
      requestAnimationFrame(check);
    });
  }

  function waitForMenuClosed(timeoutMs = 150) {
    return new Promise((resolve) => {
      const start = performance.now();
      function check() {
        if (disposed || queryMenuItems().length === 0) {
          resolve(true);
          return;
        }
        if (performance.now() - start >= timeoutMs) {
          resolve(false);
          return;
        }
        requestAnimationFrame(check);
      }
      requestAnimationFrame(check);
    });
  }

  function triggerNativeOpen(trigger) {
    if (!trigger) return;
    bypassNativeOnce = true;
    try {
      try {
        trigger.dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          button: 0,
          isPrimary: true,
        }));
      } catch (_) {}
      try {
        trigger.dispatchEvent(new MouseEvent('mousedown', {
          bubbles: true,
          cancelable: true,
          button: 0,
        }));
      } catch (_) {}
      try {
        trigger.dispatchEvent(new PointerEvent('pointerup', {
          bubbles: true,
          cancelable: true,
          button: 0,
          isPrimary: true,
        }));
      } catch (_) {}
      try {
        trigger.dispatchEvent(new MouseEvent('mouseup', {
          bubbles: true,
          cancelable: true,
          button: 0,
        }));
      } catch (_) {}
      trigger.click();
    } finally {
      bypassNativeOnce = false;
    }
  }

  let suppressInternalEscape = false;

  async function closeNativeMenuQuietly(trigger) {
    if (queryMenuItems().length === 0) return;
    suppressInternalEscape = true;
    try {
      const escInit = {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        which: 27,
        bubbles: true,
        cancelable: true,
      };
      const target =
        document.activeElement && document.activeElement !== document.body
          ? document.activeElement
          : document;
      target.dispatchEvent(new KeyboardEvent('keydown', escInit));
      if (target !== document) {
        document.dispatchEvent(new KeyboardEvent('keydown', escInit));
      }
    } catch (_) {} finally {
      suppressInternalEscape = false;
    }

    const closedByEsc = await waitForMenuClosed(120);
    if (!closedByEsc && !disposed && queryMenuItems().length > 0 && trigger) {
      triggerNativeOpen(trigger);
      await waitForMenuClosed(120);
    }
    if (!disposed) {
      await new Promise((r) => requestAnimationFrame(r));
    }
  }

  function isModelContextCandidate(obj) {
    return Boolean(
      obj &&
      typeof obj === 'object' &&
      Array.isArray(obj.modelOptions) &&
      typeof obj.setSelectedModel === 'function'
    );
  }

  function findModelContext(triggerBtn) {
    if (!triggerBtn) return null;
    try {
      let fiber = null;
      let el = triggerBtn;
      for (let depth = 0; el && depth < 5 && !fiber; depth += 1) {
        const fk = Object.keys(el).find(
          (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
        );
        if (fk) {
          fiber = el[fk];
        } else {
          el = el.parentElement;
        }
      }
      if (!fiber) return null;

      let cur = fiber;
      while (cur) {
        const p = cur.memoizedProps;
        if (p) {
          if (isModelContextCandidate(p.value)) return p.value;
          if (isModelContextCandidate(p)) return p;
        }

        let dep = cur.dependencies && cur.dependencies.firstContext;
        let depGuard = 0;
        while (dep && depGuard < 32) {
          const ctxVal = dep.context && dep.context._currentValue;
          if (isModelContextCandidate(ctxVal)) return ctxVal;
          dep = dep.next;
          depGuard += 1;
        }

        let st = cur.memoizedState;
        let stGuard = 0;
        while (st && stGuard < 32) {
          const val = st.memoizedState;
          if (isModelContextCandidate(val)) return val;
          if (Array.isArray(val) && isModelContextCandidate(val[0])) return val[0];
          st = st.next;
          stGuard += 1;
        }

        cur = cur.return;
      }
    } catch (_) {}
    return null;
  }

  function parseReactResetSeconds(rt) {
    if (rt == null) return null;
    let epochSec = null;
    if (typeof rt === 'number' && Number.isFinite(rt)) {
      epochSec = rt > 1e11 ? Math.floor(rt / 1000) : Math.floor(rt);
    } else if (typeof rt === 'object' && rt.seconds != null) {
      const n = Number(rt.seconds);
      if (Number.isFinite(n)) epochSec = n;
    } else if (typeof rt === 'string') {
      const num = Number(rt);
      if (Number.isFinite(num) && num > 0) {
        epochSec = num > 1e11 ? Math.floor(num / 1000) : Math.floor(num);
      } else {
        const ms = Date.parse(rt);
        if (Number.isFinite(ms)) epochSec = Math.floor(ms / 1000);
      }
    }
    if (epochSec == null) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (epochSec > nowSec - 60 && epochSec > 1e9) {
      return Math.max(0, epochSec - nowSec);
    }
    return epochSec > 0 && epochSec < 31536000 ? epochSec : null;
  }

  function readCatalogFromReactContext(trigger) {
    const ctx = findModelContext(trigger);
    if (!ctx) return null;

    const rawOpts = [];
    const seen = new Set();
    const pushOpt = (opt) => {
      if (!opt || !opt.label) return;
      const key = String(opt.modelId || opt.value || opt.label);
      if (seen.has(key)) return;
      seen.add(key);
      rawOpts.push(opt);
    };

    if (Array.isArray(ctx.modelSorts)) {
      for (const sort of ctx.modelSorts) {
        if (!Array.isArray(sort && sort.groups)) continue;
        for (const grp of sort.groups) {
          if (!Array.isArray(grp && grp.options)) continue;
          for (const opt of grp.options) pushOpt(opt);
        }
      }
    }
    if (Array.isArray(ctx.modelOptions)) {
      for (const opt of ctx.modelOptions) pushOpt(opt);
    }
    if (rawOpts.length === 0) return null;

    const sel = ctx.selectedModel || null;
    const selKey = sel ? String(sel.value || sel.modelId || sel.label || '') : '';
    const optMap = new Map();
    const quotaByBase = {};
    const catalog = [];

    for (let i = 0; i < rawOpts.length; i += 1) {
      const opt = rawOpts[i];
      const label = String(opt.label || '').trim();
      if (!label) continue;
      const optKey = String(opt.value || opt.modelId || label);
      const isSelected = Boolean(
        (selKey && optKey === selKey) ||
        (sel && sel.label && sel.label === label)
      );
      optMap.set(label, opt);
      catalog.push({
        label,
        description: String(opt.tagDescription || opt.description || '').trim(),
        selected: isSelected,
        disabled: Boolean(opt.disabled),
        index: i,
      });

      const q = opt.quotaInfo;
      if (q && typeof q.remainingFraction === 'number' && Number.isFinite(q.remainingFraction)) {
        const parsed = matchElementForModelLabel(label);
        const base = parsed.baseName || label;
        const resetSec = parseReactResetSeconds(q.resetTime);
        if (!quotaByBase[base] || isSelected) {
          quotaByBase[base] = {
            name: base,
            remainingFraction: Math.max(0, Math.min(1, q.remainingFraction)),
            fiveFraction: Math.max(0, Math.min(1, q.remainingFraction)),
            weeklyFraction: null,
            resetTimeSeconds: resetSec,
            fiveResetSeconds: resetSec,
            weeklyResetSeconds: null,
          };
        }
      }
    }

    reactOptByLabel = optMap;

    // Seed fallback quota from React context when LS RPC quota hasn't arrived yet
    const baseKeys = Object.keys(quotaByBase);
    if ((!cachedQuota || !cachedQuota.ok) && baseKeys.length > 0) {
      const geminiModels = [];
      const thirdPartyModels = [];
      let geminiEntry = null;
      let thirdEntry = null;
      for (const base of baseKeys) {
        if (/^gemini|^orchestrator/i.test(base)) {
          geminiModels.push(base);
          if (!geminiEntry || quotaByBase[base].remainingFraction < geminiEntry.remainingFraction) {
            geminiEntry = quotaByBase[base];
          }
        } else {
          thirdPartyModels.push(base);
          if (!thirdEntry || quotaByBase[base].remainingFraction < thirdEntry.remainingFraction) {
            thirdEntry = quotaByBase[base];
          }
        }
      }
      const groups = [];
      if (geminiEntry) {
        groups.push({
          name: 'Gemini Models',
          models: geminiModels,
          remainingFraction: geminiEntry.remainingFraction,
          fiveFraction: geminiEntry.fiveFraction,
          weeklyFraction: null,
          resetTimeSeconds: geminiEntry.resetTimeSeconds,
          fiveResetSeconds: geminiEntry.fiveResetSeconds,
          weeklyResetSeconds: null,
        });
      }
      if (thirdEntry) {
        groups.push({
          name: 'Claude & GPT',
          models: thirdPartyModels,
          remainingFraction: thirdEntry.remainingFraction,
          fiveFraction: thirdEntry.fiveFraction,
          weeklyFraction: null,
          resetTimeSeconds: thirdEntry.resetTimeSeconds,
          fiveResetSeconds: thirdEntry.fiveResetSeconds,
          weeklyResetSeconds: null,
        });
      }
      cachedQuota = {
        ok: true,
        fetchedAt: Date.now(),
        byModelBase: quotaByBase,
        groups,
        source: 'react-context',
      };
    }

    return catalog;
  }

  async function probeNativeMenu(preferredTrigger) {
    const adapter = window.__geminiPeriodicHostAdapter;
    if (adapter && typeof adapter.getCatalog === 'function') {
      const list = await adapter.getCatalog();
      if (Array.isArray(list)) {
        cachedCatalog = list.map((item, idx) => ({
          label: String(item.label || ''),
          description: String(item.description || ''),
          selected: Boolean(item.selected),
          disabled: Boolean(item.disabled),
          index: typeof item.index === 'number' ? item.index : idx,
        }));
      }
      return cachedCatalog;
    }

    const trigger = preferredTrigger || findTriggerButton();
    if (!trigger) return cachedCatalog;

    // Fast path: read complete model catalog + reasoning effort tiers directly from Antigravity's React context (0ms, zero flicker)
    const reactCatalog = readCatalogFromReactContext(trigger);
    if (Array.isArray(reactCatalog) && reactCatalog.length > 0) {
      cachedCatalog = reactCatalog;
      return cachedCatalog;
    }

    const alreadyOpen = queryMenuItems().length > 0;
    const releaseHide = acquireHideMenuStyle();
    try {
      if (!alreadyOpen) {
        triggerNativeOpen(trigger);
      }
      const nodes = await waitForMenuItems(250);
      if (nodes.length > 0) {
        cachedCatalog = nodes.map((node, idx) => {
          const scraped = scrapeMenuItem(node, idx);
          return {
            label: scraped.label,
            description: scraped.description,
            selected: scraped.selected,
            disabled: scraped.disabled,
            index: scraped.index,
          };
        });
      }
      if (!alreadyOpen) {
        await closeNativeMenuQuietly(trigger);
      }
    } finally {
      bypassNativeOnce = false;
      releaseHide();
    }
    return cachedCatalog;
  }

  async function selectModelInHost(label, preferredTrigger) {
    if (!label) return false;
    const adapter = window.__geminiPeriodicHostAdapter;
    if (adapter && typeof adapter.selectModel === 'function') {
      await adapter.selectModel(label);
      const updated = typeof adapter.getCatalog === 'function' ? await adapter.getCatalog() : null;
      if (Array.isArray(updated)) {
        cachedCatalog = updated.map((item, idx) => ({
          label: String(item.label || ''),
          description: String(item.description || ''),
          selected: Boolean(item.selected),
          disabled: Boolean(item.disabled),
          index: typeof item.index === 'number' ? item.index : idx,
        }));
      } else {
        cachedCatalog = cachedCatalog.map((item) => ({
          ...item,
          selected: item.label === label,
        }));
      }
      return true;
    }

    const trigger = preferredTrigger || findTriggerButton();
    if (!trigger) return false;

    // Fast path: apply model + reasoning effort directly via Antigravity's React model context
    const ctx = findModelContext(trigger);
    if (ctx && typeof ctx.setSelectedModel === 'function') {
      if (reactOptByLabel.size === 0) {
        readCatalogFromReactContext(trigger);
      }
      const targetOpt = reactOptByLabel.get(label);
      if (targetOpt && !targetOpt.disabled) {
        ctx.setSelectedModel(targetOpt);
        cachedCatalog = cachedCatalog.map((item) => ({
          ...item,
          selected: item.label === label,
        }));
        return true;
      }
    }

    const releaseHide = acquireHideMenuStyle();
    try {
      if (queryMenuItems().length === 0) {
        triggerNativeOpen(trigger);
      }
      const nodes = await waitForMenuItems(250);
      const scraped = nodes.map((node, idx) => scrapeMenuItem(node, idx));
      const targetNorm = normalizeText(label);
      const match =
        scraped.find((item) => item.label === label) ||
        scraped.find((item) => normalizeText(item.label) === targetNorm);
      if (match && match._node) {
        match._node.click();
        await waitForMenuClosed(120);
        if (!disposed) {
          await new Promise((r) => requestAnimationFrame(r));
        }
        cachedCatalog = cachedCatalog.map((item) => ({
          ...item,
          selected: item.label === label,
        }));
        return true;
      }
      await closeNativeMenuQuietly(trigger);
      return false;
    } finally {
      bypassNativeOnce = false;
      releaseHide();
    }
  }

  function openNativeMenu(preferredTrigger) {
    const adapter = window.__geminiPeriodicHostAdapter;
    if (adapter && typeof adapter.openNativeMenu === 'function') {
      adapter.openNativeMenu();
      return;
    }
    const trigger = preferredTrigger || findTriggerButton();
    if (!trigger) return;
    triggerNativeOpen(trigger);
  }

  function requestQuota() {
    const adapter = window.__geminiPeriodicHostAdapter;
    if (adapter && typeof adapter.getQuota === 'function') {
      Promise.resolve(adapter.getQuota())
        .then((res) => {
          if (!disposed && res && res.ok) {
            cachedQuota = res;
            if (modalOpen) {
              renderUsageButton();
              renderBanner();
              if (usageViewOpen) renderUsageView();
            }
          }
        })
        .catch(() => {});
      return;
    }

    const bindingFn = window[PT_BINDING_NAME];
    if (typeof bindingFn !== 'function') return;

    const id = 'pt_' + (++reqSeq);
    const promise = new Promise((resolve) => {
      const timer = setTimeout(() => {
        pendingRequests.delete(id);
        resolve(null);
      }, 4500);
      pendingRequests.set(id, { resolve, timer });
    });

    try {
      bindingFn(JSON.stringify({ id, type: 'quota' }));
    } catch (_) {
      const entry = pendingRequests.get(id);
      if (entry) {
        clearTimeout(entry.timer);
        pendingRequests.delete(id);
      }
      return;
    }

    promise.then((result) => {
      if (disposed || !result || !result.ok) return;
      cachedQuota = result;
      if (modalOpen) {
        renderUsageButton();
        renderBanner();
        if (usageViewOpen) renderUsageView();
      }
    });
  }

  function getAccentForSymbol(symbol) {
    if (ELEMENT_ACCENTS && ELEMENT_ACCENTS[symbol]) {
      return ELEMENT_ACCENTS[symbol];
    }
    return DEFAULT_ACTIVE_ACCENT || {
      bg: '#7DD3FC',
      fg: '#1E1F20',
      glow: 'rgba(125, 211, 252, 0.45)',
      shape: 'circle',
      labelZh: 'Gemini 元素模型',
      subtitle: 'Active element-named Gemini model',
    };
  }

  function getActiveInfo() {
    const activeLabel = cachedGrouped.activeLabel || null;
    if (!activeLabel) {
      return { activeLabel: null, activeSymbol: null, activeOtherBaseName: null, activeTier: null };
    }
    const parsed = matchElementForModelLabel(activeLabel);
    if (parsed && parsed.symbol && cachedGrouped.bySymbol[parsed.symbol]) {
      return {
        activeLabel,
        activeSymbol: parsed.symbol,
        activeOtherBaseName: null,
        activeTier: parsed.tier || null,
      };
    }
    const other = (cachedGrouped.otherModels || []).find((m) =>
      m.variants.some((v) => v.label === activeLabel)
    );
    return {
      activeLabel,
      activeSymbol: null,
      activeOtherBaseName: other ? other.baseName : (parsed ? parsed.baseName : null),
      activeTier: parsed ? parsed.tier : null,
    };
  }

  function getDefaultTarget() {
    const active = getActiveInfo();
    if (active.activeSymbol) {
      return { kind: 'element', symbol: active.activeSymbol };
    }
    if (active.activeOtherBaseName) {
      return { kind: 'other', baseName: active.activeOtherBaseName };
    }
    const firstSym = Object.keys(cachedGrouped.bySymbol || {})[0];
    if (firstSym) {
      return { kind: 'element', symbol: firstSym };
    }
    if ((cachedGrouped.otherModels || []).length > 0) {
      return { kind: 'other', baseName: cachedGrouped.otherModels[0].baseName };
    }
    return { kind: 'element', symbol: 'Ne' };
  }

  function pickNearestVariant(variants, activeLabel) {
    if (!Array.isArray(variants) || variants.length === 0) return null;
    const available = variants.filter((v) => !v.disabled);
    if (available.length === 0) return null;
    if (available.length === 1) return available[0];

    const activeTier = activeLabel ? matchElementForModelLabel(activeLabel).tier : null;
    const order = Array.isArray(TIER_ORDER) && TIER_ORDER.length > 0
      ? TIER_ORDER
      : ['Low', 'Medium', 'High', 'XHigh'];

    if (activeTier) {
      const exact = available.find((v) => v.tier === activeTier);
      if (exact) return exact;
      const targetIdx = order.indexOf(activeTier);
      if (targetIdx !== -1) {
        let best = available[0];
        let bestDist = Infinity;
        for (const v of available) {
          const idx = order.indexOf(v.tier);
          const dist = idx === -1 ? 99 : Math.abs(idx - targetIdx);
          if (dist < bestDist) {
            bestDist = dist;
            best = v;
          }
        }
        return best;
      }
    }

    return (
      available.find((v) => v.tier === 'High') ||
      available.find((v) => v.tier === 'Medium') ||
      available[0]
    );
  }

  function findQuotaForModel(baseName, variants) {
    if (!cachedQuota || !cachedQuota.ok || !cachedQuota.byModelBase) return null;
    const map = cachedQuota.byModelBase;

    if (baseName && map[baseName]) return map[baseName];

    const entries = Object.entries(map);
    const normBase = normalizeText(baseName).toLowerCase();
    for (const [key, val] of entries) {
      if (normalizeText(key).toLowerCase() === normBase) {
        return val;
      }
    }

    if (Array.isArray(variants)) {
      for (const v of variants) {
        if (map[v.label]) return map[v.label];
        const vNorm = normalizeText(v.label).toLowerCase();
        for (const [key, val] of entries) {
          const kNorm = normalizeText(key).toLowerCase();
          if (kNorm === vNorm || (kNorm && normBase.includes(kNorm)) || (normBase && kNorm.includes(normBase))) {
            return val;
          }
        }
      }
    }

    for (const [key, val] of entries) {
      const kNorm = normalizeText(key).toLowerCase();
      if (kNorm && (normBase.includes(kNorm) || kNorm.includes(normBase))) {
        return val;
      }
    }
    return null;
  }

  function makeMonogram(name) {
    const words = normalizeText(name).split(/[\\s-]+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return (words[0] || 'AI').slice(0, 2).toUpperCase();
  }

  function ensureShadowUI() {
    if (host && shadow && els) return;

    host = document.createElement('div');
    host.setAttribute(PT_HOST_ATTR, '1');
    shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = \`
      :host {
        all: initial;
      }
      *, *::before, *::after {
        box-sizing: border-box;
      }
      .pt-backdrop {
        --pt-backdrop-bg: rgba(0, 0, 0, 0.56);
        --pt-surface: #1E1F20;
        --pt-dialog-shadow: 0 28px 90px rgba(0, 0, 0, 0.68), 0 0 0 1px rgba(255, 255, 255, 0.06);
        --pt-text: #E3E3E3;
        --pt-text-muted: #9AA0A6;
        --pt-tile-bg: #282A2C;
        --pt-tile-fg: #C4C7C5;
        --pt-tile-hover-bg: #34373A;
        --pt-glow-spread: 0 0 18px;
        --pt-current-outline: rgba(255, 255, 255, 0.92);
        --pt-locked-outline: rgba(255, 255, 255, 0.56);
        --pt-focus-ring: #8AB4F8;
        --pt-ghost-border: rgba(255, 255, 255, 0.10);
        --pt-ghost-hover-bg: rgba(255, 255, 255, 0.06);
        --pt-ghost-hover-border: rgba(255, 255, 255, 0.20);
        --pt-close-hover-bg: rgba(255, 255, 255, 0.08);
        --pt-pill-current-border: #8AB4F8;
        --pt-pill-current-fg: #E8F0FE;
        --pt-pill-current-bg: rgba(138, 180, 248, 0.12);
        --pt-pill-locked-border: rgba(255, 255, 255, 0.36);
        --pt-banner-bg: #2D3244;
        --pt-banner-border: rgba(154, 178, 255, 0.14);
        --pt-badge-bg: #3D435A;
        --pt-badge-fg: #E3E3E3;
        --pt-tag-fg: #D2D9EC;
        --pt-tag-bg: rgba(255, 255, 255, 0.08);
        --pt-quota-fg: #81C995;
        --pt-quota-bg: rgba(129, 201, 149, 0.14);
        --pt-quota-low-fg: #FDD663;
        --pt-quota-low-bg: rgba(253, 214, 99, 0.14);
        --pt-quota-crit-fg: #F28B82;
        --pt-quota-crit-bg: rgba(242, 139, 130, 0.15);
        --pt-desc-fg: #B8C0D4;
        --pt-tier-fg: #D2D9EC;
        --pt-tier-bg: rgba(255, 255, 255, 0.08);
        --pt-tier-border: rgba(255, 255, 255, 0.10);
        --pt-tier-hover-bg: rgba(255, 255, 255, 0.16);
        --pt-tier-hover-fg: #FFFFFF;
        --pt-tier-hover-border: rgba(255, 255, 255, 0.22);
        --pt-tier-sel-bg: #8AB4F8;
        --pt-tier-sel-fg: #1E1F20;
        --pt-tier-sel-hover-bg: #AECBFA;
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: var(--pt-backdrop-bg);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        font-family: "Google Sans", "Google Sans Flex", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif;
        color: var(--pt-text);
        -webkit-font-smoothing: antialiased;
      }
      .pt-backdrop[data-theme="light"] {
        --pt-backdrop-bg: rgba(15, 23, 42, 0.28);
        --pt-surface: #FFFFFF;
        --pt-dialog-shadow: 0 24px 72px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(15, 23, 42, 0.08);
        --pt-text: #1F1F1F;
        --pt-text-muted: #5F6368;
        --pt-tile-bg: #F1F3F6;
        --pt-tile-fg: #444746;
        --pt-tile-hover-bg: #E4E8EE;
        --pt-glow-spread: 0 4px 14px;
        --pt-current-outline: #1F1F1F;
        --pt-locked-outline: rgba(26, 115, 232, 0.60);
        --pt-focus-ring: #1A73E8;
        --pt-ghost-border: rgba(15, 23, 42, 0.14);
        --pt-ghost-hover-bg: rgba(15, 23, 42, 0.05);
        --pt-ghost-hover-border: rgba(15, 23, 42, 0.26);
        --pt-close-hover-bg: rgba(15, 23, 42, 0.07);
        --pt-pill-current-border: #1A73E8;
        --pt-pill-current-fg: #174EA6;
        --pt-pill-current-bg: #E8F0FE;
        --pt-pill-locked-border: rgba(26, 115, 232, 0.45);
        --pt-banner-bg: #EDF2FA;
        --pt-banner-border: rgba(26, 115, 232, 0.16);
        --pt-badge-bg: #DCE6F7;
        --pt-badge-fg: #1F1F1F;
        --pt-tag-fg: #2C3E66;
        --pt-tag-bg: rgba(26, 115, 232, 0.10);
        --pt-quota-fg: #137333;
        --pt-quota-bg: #E6F4EA;
        --pt-quota-low-fg: #B06000;
        --pt-quota-low-bg: #FEF7E0;
        --pt-quota-crit-fg: #C5221F;
        --pt-quota-crit-bg: #FCE8E6;
        --pt-desc-fg: #444746;
        --pt-tier-fg: #3C4043;
        --pt-tier-bg: #FFFFFF;
        --pt-tier-border: rgba(15, 23, 42, 0.14);
        --pt-tier-hover-bg: #F4F7FC;
        --pt-tier-hover-fg: #1F1F1F;
        --pt-tier-hover-border: rgba(26, 115, 232, 0.35);
        --pt-tier-sel-bg: #1A73E8;
        --pt-tier-sel-fg: #FFFFFF;
        --pt-tier-sel-hover-bg: #1765CC;
      }
      .pt-backdrop[hidden] {
        display: none;
      }
      .pt-dialog {
        background: var(--pt-surface);
        border-radius: 24px;
        padding: 22px 26px 20px;
        width: min(980px, calc(100vw - 32px));
        max-height: calc(100vh - 32px);
        overflow-y: auto;
        box-shadow: var(--pt-dialog-shadow);
        animation: ptDialogEnter 160ms cubic-bezier(0.2, 0, 0, 1);
      }
      @keyframes ptDialogEnter {
        from {
          opacity: 0;
          transform: scale(0.96);
        }
        to {
          opacity: 1;
          transform: scale(1);
        }
      }
      .pt-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 14px;
      }
      .pt-title {
        margin: 0;
        font-size: 20px;
        font-weight: 400;
        color: var(--pt-text);
        letter-spacing: -0.01em;
        line-height: 1.25;
      }
      .pt-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .pt-native-btn {
        font-family: inherit;
        font-size: 12px;
        color: var(--pt-text-muted);
        background: transparent;
        border: 1px solid var(--pt-ghost-border);
        border-radius: 999px;
        padding: 5px 12px;
        cursor: pointer;
        line-height: 1.25;
        transition: color 120ms ease, background-color 120ms ease, border-color 120ms ease;
      }
      .pt-native-btn:hover {
        color: var(--pt-text);
        background: var(--pt-ghost-hover-bg);
        border-color: var(--pt-ghost-hover-border);
      }
      .pt-close-btn {
        font-family: inherit;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: none;
        background: transparent;
        color: var(--pt-text-muted);
        font-size: 22px;
        font-weight: 300;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        transition: color 120ms ease, background-color 120ms ease;
      }
      .pt-close-btn:hover {
        color: var(--pt-text);
        background: var(--pt-close-hover-bg);
      }
      .pt-grid {
        display: grid;
        grid-template-columns: repeat(18, minmax(0, 1fr));
        gap: 7px;
      }
      .pt-row-spacer {
        grid-row: 8;
        grid-column: 1 / -1;
        height: 10px;
        pointer-events: none;
      }
      .pt-tile {
        aspect-ratio: 1 / 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        border: none;
        margin: 0;
        padding: 1px;
        min-width: 0;
        font-family: inherit;
        background: var(--pt-tile-bg);
        color: var(--pt-tile-fg);
        border-radius: 9px;
        cursor: pointer;
        position: relative;
        user-select: none;
        transition: transform 120ms cubic-bezier(0.2, 0, 0, 1), background-color 120ms ease, box-shadow 120ms ease;
      }
      .pt-tile:hover {
        background: var(--pt-tile-hover-bg);
        transform: scale(1.05);
        z-index: 4;
      }
      .pt-tile.is-accented {
        background: var(--pt-bg);
        color: var(--pt-fg);
        box-shadow: var(--pt-glow-spread) var(--pt-glow);
      }
      .pt-tile.is-accented:hover {
        background: var(--pt-bg);
        transform: scale(1.07);
        z-index: 6;
      }
      .pt-tile.shape-circle {
        border-radius: 50%;
      }
      .pt-tile.shape-squircle {
        border-radius: 12px;
      }
      .pt-tile.is-current {
        box-shadow: inset 0 0 0 2px var(--pt-surface), 0 0 0 2px var(--pt-current-outline);
        z-index: 4;
      }
      .pt-tile.is-accented.is-current {
        box-shadow: inset 0 0 0 2px var(--pt-surface), 0 0 0 2px var(--pt-current-outline), var(--pt-glow-spread) var(--pt-glow);
      }
      .pt-tile.is-locked:not(.is-current) {
        outline: 1.5px dashed var(--pt-focus-ring);
        outline-offset: 1px;
        z-index: 3;
      }
      .pt-tile:focus-visible,
      .pt-other-pill:focus-visible,
      .pt-tier-btn:focus-visible,
      .pt-native-btn:focus-visible,
      .pt-close-btn:focus-visible {
        outline: 2px solid var(--pt-focus-ring);
        outline-offset: 2px;
      }
      .pt-z {
        font-size: 9.5px;
        line-height: 1;
        opacity: 0.78;
        font-weight: 400;
      }
      .pt-sym {
        font-size: 13.5px;
        font-weight: 500;
        line-height: 1.15;
      }
      .pt-other-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 12px;
        align-items: center;
      }
      .pt-other-bar[hidden] {
        display: none;
      }
      .pt-other-pill {
        font-family: inherit;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: var(--pt-tile-bg);
        border: 1px solid transparent;
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 12px;
        color: var(--pt-tile-fg);
        cursor: pointer;
        line-height: 1.25;
        transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
      }
      .pt-other-sub {
        font-size: 10.5px;
        opacity: 0.68;
        font-weight: 400;
      }
      .pt-other-pill:hover {
        background: var(--pt-tile-hover-bg);
        color: var(--pt-text);
      }
      .pt-other-pill.is-current {
        border-color: var(--pt-pill-current-border);
        color: var(--pt-pill-current-fg);
        background: var(--pt-pill-current-bg);
        font-weight: 500;
      }
      .pt-other-pill.is-locked:not(.is-current) {
        border: 1px dashed var(--pt-focus-ring);
        color: var(--pt-text);
        background: var(--pt-tile-hover-bg);
      }
      .pt-banner {
        margin-top: 14px;
        background: var(--pt-banner-bg);
        border: 1px solid var(--pt-banner-border);
        border-radius: 16px;
        padding: 12px 16px;
        min-height: 76px;
        display: flex;
        align-items: center;
        gap: 14px;
      }
      .pt-badge {
        width: 52px;
        height: 52px;
        flex-shrink: 0;
        border-radius: 11px;
        background: var(--pt-badge-bg);
        color: var(--pt-badge-fg);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 3px;
        text-align: center;
      }
      .pt-badge-z {
        font-size: 9px;
        line-height: 1;
        opacity: 0.8;
      }
      .pt-badge-sym {
        font-size: 18px;
        font-weight: 500;
        line-height: 1.15;
      }
      .pt-badge-mass {
        font-size: 8.5px;
        line-height: 1;
        opacity: 0.74;
      }
      .pt-badge-mono {
        font-size: 16px;
        font-weight: 500;
        letter-spacing: 0.02em;
      }
      .pt-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .pt-info-top {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }
      .pt-info-title {
        font-size: 15px;
        font-weight: 500;
        color: var(--pt-text);
        line-height: 1.25;
      }
      .pt-info-tag {
        font-size: 11.5px;
        color: var(--pt-tag-fg);
        background: var(--pt-tag-bg);
        border-radius: 999px;
        padding: 2px 9px;
        line-height: 1.35;
      }
      .pt-info-quota {
        font-size: 11.5px;
        color: var(--pt-quota-fg);
        background: var(--pt-quota-bg);
        border-radius: 999px;
        padding: 2px 9px;
        line-height: 1.35;
      }
      .pt-info-quota.is-low {
        color: var(--pt-quota-low-fg);
        background: var(--pt-quota-low-bg);
      }
      .pt-info-quota.is-critical {
        color: var(--pt-quota-crit-fg);
        background: var(--pt-quota-crit-bg);
      }
      .pt-info-desc {
        font-size: 12.5px;
        color: var(--pt-desc-fg);
        line-height: 1.4;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pt-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      .pt-actions[hidden] {
        display: none;
      }
      .pt-tier-btn {
        font-family: inherit;
        font-size: 12px;
        font-weight: 500;
        color: var(--pt-tier-fg);
        background: var(--pt-tier-bg);
        border: 1px solid var(--pt-tier-border);
        border-radius: 999px;
        padding: 6px 12px;
        cursor: pointer;
        line-height: 1.2;
        transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
      }
      .pt-tier-btn:hover:not(:disabled) {
        background: var(--pt-tier-hover-bg);
        color: var(--pt-tier-hover-fg);
        border-color: var(--pt-tier-hover-border);
      }
      .pt-tier-btn.is-selected {
        background: var(--pt-tier-sel-bg);
        color: var(--pt-tier-sel-fg);
        border-color: var(--pt-tier-sel-bg);
      }
      .pt-tier-btn.is-selected:hover:not(:disabled) {
        background: var(--pt-tier-sel-hover-bg);
        border-color: var(--pt-tier-sel-hover-bg);
        color: var(--pt-tier-sel-fg);
      }
      .pt-tier-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .pt-usage-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .pt-usage-btn.is-active {
        color: var(--pt-text);
        border-color: var(--pt-focus-ring);
        background: var(--pt-pill-current-bg);
      }
      .pt-usage-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        flex-shrink: 0;
        background: var(--pt-quota-fg);
      }
      .pt-usage-dot.is-low {
        background: var(--pt-quota-low-fg);
      }
      .pt-usage-dot.is-critical {
        background: var(--pt-quota-crit-fg);
      }
      .pt-table-view[hidden],
      .pt-usage-view[hidden] {
        display: none;
      }
      .pt-usage-view {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding-top: 2px;
      }
      .pt-usage-sub {
        font-size: 12.5px;
        color: var(--pt-text-muted);
      }
      .pt-usage-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 12px;
      }
      .pt-usage-card {
        background: var(--pt-banner-bg);
        border: 1px solid var(--pt-banner-border);
        border-radius: 16px;
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .pt-usage-card-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .pt-usage-card-name {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 500;
        color: var(--pt-text);
      }
      .pt-usage-pct {
        font-size: 18px;
        font-weight: 600;
        color: var(--pt-quota-fg);
        font-variant-numeric: tabular-nums;
      }
      .pt-usage-pct.is-low {
        color: var(--pt-quota-low-fg);
      }
      .pt-usage-pct.is-critical {
        color: var(--pt-quota-crit-fg);
      }
      .pt-usage-meters {
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .pt-usage-meter {
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .pt-usage-meter-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11.5px;
        color: var(--pt-desc-fg);
      }
      .pt-usage-track {
        height: 6px;
        border-radius: 999px;
        background: var(--pt-tag-bg);
        overflow: hidden;
      }
      .pt-usage-fill {
        height: 100%;
        border-radius: 999px;
        background: var(--pt-quota-fg);
        transition: width 220ms ease;
      }
      .pt-usage-fill.is-low {
        background: var(--pt-quota-low-fg);
      }
      .pt-usage-fill.is-critical {
        background: var(--pt-quota-crit-fg);
      }
      .pt-usage-models {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .pt-usage-model-chip {
        font-size: 11px;
        color: var(--pt-tag-fg);
        background: var(--pt-tag-bg);
        border-radius: 999px;
        padding: 2px 8px;
      }
      .pt-usage-empty {
        background: var(--pt-banner-bg);
        border: 1px solid var(--pt-banner-border);
        border-radius: 16px;
        padding: 28px 20px;
        text-align: center;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .pt-usage-empty-title {
        font-size: 14px;
        font-weight: 500;
        color: var(--pt-text);
      }
      .pt-usage-empty-hint {
        font-size: 12.5px;
        color: var(--pt-desc-fg);
      }
      .pt-usage-footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
      }
      @media (max-width: 720px) {
        .pt-dialog {
          padding: 16px 14px 14px;
          border-radius: 18px;
        }
        .pt-grid {
          gap: 3px;
        }
        .pt-z {
          font-size: 7.5px;
        }
        .pt-sym {
          font-size: 10.5px;
        }
        .pt-banner {
          flex-wrap: wrap;
        }
        .pt-info-desc {
          white-space: normal;
        }
      }
    \`;

    const backdrop = document.createElement('div');
    backdrop.className = 'pt-backdrop';
    backdrop.setAttribute('hidden', '');
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Elemental Picker');

    const dialog = document.createElement('div');
    dialog.className = 'pt-dialog';

    const header = document.createElement('div');
    header.className = 'pt-header';

    const title = document.createElement('h2');
    title.className = 'pt-title';
    title.textContent = 'Elemental Picker';

    const headerActions = document.createElement('div');
    headerActions.className = 'pt-header-actions';

    const usageBtn = document.createElement('button');
    usageBtn.type = 'button';
    usageBtn.className = 'pt-native-btn pt-usage-btn';
    usageBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      setUsageViewOpen(!usageViewOpen);
    });

    const langBtn = document.createElement('button');
    langBtn.type = 'button';
    langBtn.className = 'pt-native-btn pt-lang-btn';
    langBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      cycleLang();
    });

    const nativeBtn = document.createElement('button');
    nativeBtn.type = 'button';
    nativeBtn.className = 'pt-native-btn';
    nativeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      closeModal();
      setTimeout(() => {
        if (!disposed) openNativeMenu();
      }, 0);
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pt-close-btn';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closeModal);

    headerActions.append(usageBtn, langBtn, nativeBtn, closeBtn);
    header.append(title, headerActions);

    const tableView = document.createElement('div');
    tableView.className = 'pt-table-view';

    const grid = document.createElement('div');
    grid.className = 'pt-grid';

    const otherBar = document.createElement('div');
    otherBar.className = 'pt-other-bar';
    otherBar.setAttribute('hidden', '');

    const banner = document.createElement('div');
    banner.className = 'pt-banner';

    const badge = document.createElement('div');
    badge.className = 'pt-badge';

    const info = document.createElement('div');
    info.className = 'pt-info';

    const infoTop = document.createElement('div');
    infoTop.className = 'pt-info-top';

    const infoTitle = document.createElement('span');
    infoTitle.className = 'pt-info-title';

    const infoTag = document.createElement('span');
    infoTag.className = 'pt-info-tag';

    const infoQuota = document.createElement('span');
    infoQuota.className = 'pt-info-quota';
    infoQuota.setAttribute('hidden', '');

    infoTop.append(infoTitle, infoTag, infoQuota);

    const infoDesc = document.createElement('div');
    infoDesc.className = 'pt-info-desc';

    info.append(infoTop, infoDesc);

    const actions = document.createElement('div');
    actions.className = 'pt-actions';
    actions.setAttribute('hidden', '');

    banner.append(badge, info, actions);
    tableView.append(grid, otherBar, banner);

    const usageView = document.createElement('div');
    usageView.className = 'pt-usage-view';
    usageView.setAttribute('hidden', '');

    dialog.append(header, tableView, usageView);
    backdrop.appendChild(dialog);

    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        closeModal();
      }
    });

    grid.addEventListener('mouseleave', () => {
      if (!lockedByUser && hoveredTarget) {
        hoveredTarget = null;
        renderBanner();
      }
    });

    otherBar.addEventListener('mouseleave', () => {
      if (!lockedByUser && hoveredTarget) {
        hoveredTarget = null;
        renderBanner();
      }
    });

    shadow.append(style, backdrop);
    (document.body || document.documentElement).appendChild(host);

    els = {
      backdrop,
      dialog,
      titleEl: title,
      usageBtn,
      langBtn,
      nativeBtn,
      closeBtn,
      tableView,
      usageView,
      grid,
      otherBar,
      badge,
      infoTitle,
      infoTag,
      infoQuota,
      infoDesc,
      actions,
    };
  }

  function renderGrid() {
    if (!els) return;
    const { grid } = els;
    grid.textContent = '';

    const active = getActiveInfo();
    const lockedSym = lockedTarget && lockedTarget.kind === 'element' ? lockedTarget.symbol : null;

    const spacer = document.createElement('div');
    spacer.className = 'pt-row-spacer';
    spacer.setAttribute('aria-hidden', 'true');
    grid.appendChild(spacer);

    for (const el of (Array.isArray(ELEMENTS) ? ELEMENTS : [])) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pt-tile';
      btn.dataset.symbol = el.symbol;
      btn.style.gridRow = String(el.row);
      btn.style.gridColumn = String(el.col);
      btn.setAttribute('aria-label', \`\${el.z} \${el.name} (\${el.symbol})\`);

      const group = cachedGrouped.bySymbol ? cachedGrouped.bySymbol[el.symbol] : null;
      const accentMeta = ELEMENT_ACCENTS ? ELEMENT_ACCENTS[el.symbol] : null;
      const isEasterEgg = Boolean(accentMeta && accentMeta.easterEgg);
      const isActiveModelEl = Boolean(group && Array.isArray(group.variants) && group.variants.length > 0);

      if (isActiveModelEl || isEasterEgg) {
        const accent = getAccentForSymbol(el.symbol);
        btn.classList.add('is-accented');
        btn.classList.add(accent.shape === 'squircle' ? 'shape-squircle' : 'shape-circle');
        btn.style.setProperty('--pt-bg', accent.bg);
        btn.style.setProperty('--pt-fg', accent.fg);
        btn.style.setProperty('--pt-glow', accent.glow);
      }

      if (active.activeSymbol === el.symbol) {
        btn.classList.add('is-current');
      } else if (lockedByUser && lockedSym === el.symbol) {
        btn.classList.add('is-locked');
      }

      const zSpan = document.createElement('span');
      zSpan.className = 'pt-z';
      zSpan.textContent = String(el.z);

      const symSpan = document.createElement('span');
      symSpan.className = 'pt-sym';
      symSpan.textContent = el.symbol;

      btn.append(zSpan, symSpan);

      btn.addEventListener('mouseenter', () => {
        if (!lockedByUser) {
          hoveredTarget = { kind: 'element', symbol: el.symbol };
          renderBanner();
        }
      });

      btn.addEventListener('click', async () => {
        const g = cachedGrouped.bySymbol ? cachedGrouped.bySymbol[el.symbol] : null;
        if (g && Array.isArray(g.variants) && g.variants.length > 0) {
          if (g.variants.length === 1) {
            const chosen = g.variants[0];
            if (!chosen.disabled) {
              await confirmVariantSelection(chosen.label);
            }
            return;
          }
          lockedTarget = { kind: 'element', symbol: el.symbol };
          lockedByUser = true;
          hoveredTarget = null;
          renderGrid();
          renderOtherBar();
          renderBanner();
          return;
        }
        // Non-model element: inspect trivia cleanly and release any prior lock
        lockedTarget = { kind: 'element', symbol: el.symbol };
        lockedByUser = false;
        hoveredTarget = null;
        renderGrid();
        renderOtherBar();
        renderBanner();
      });

      btn.addEventListener('dblclick', async () => {
        const g = cachedGrouped.bySymbol ? cachedGrouped.bySymbol[el.symbol] : null;
        if (!g || !Array.isArray(g.variants) || g.variants.length === 0) return;
        const best = pickNearestVariant(g.variants, cachedGrouped.activeLabel);
        if (best && !best.disabled) {
          await confirmVariantSelection(best.label);
        }
      });

      grid.appendChild(btn);
    }
  }

  function renderOtherBar() {
    if (!els) return;
    const { otherBar } = els;
    otherBar.textContent = '';

    const list = cachedGrouped.otherModels || [];
    if (list.length === 0) {
      otherBar.setAttribute('hidden', '');
      return;
    }

    otherBar.removeAttribute('hidden');
    const active = getActiveInfo();
    const lockedOther = lockedTarget && lockedTarget.kind === 'other' ? lockedTarget.baseName : null;

    for (const model of list) {
      const meta = typeof getOtherModelMeta === 'function' ? getOtherModelMeta(model.baseName, currentLang) : null;
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'pt-other-pill';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = model.baseName;
      pill.appendChild(nameSpan);
      if (meta && meta.shortTag) {
        const subSpan = document.createElement('span');
        subSpan.className = 'pt-other-sub';
        subSpan.textContent = meta.shortTag;
        pill.appendChild(subSpan);
        pill.title = \`\${model.baseName} · \${meta.shortTag} — \${meta.desc}\`;
      }

      if (active.activeOtherBaseName === model.baseName) {
        pill.classList.add('is-current');
      } else if (lockedByUser && lockedOther === model.baseName) {
        pill.classList.add('is-locked');
      }

      pill.addEventListener('mouseenter', () => {
        if (!lockedByUser) {
          hoveredTarget = { kind: 'other', baseName: model.baseName };
          renderBanner();
        }
      });

      pill.addEventListener('click', async () => {
        if (model.variants.length === 1) {
          const chosen = model.variants[0];
          if (!chosen.disabled) {
            await confirmVariantSelection(chosen.label);
          }
          return;
        }
        lockedTarget = { kind: 'other', baseName: model.baseName };
        lockedByUser = true;
        hoveredTarget = null;
        renderGrid();
        renderOtherBar();
        renderBanner();
      });

      pill.addEventListener('dblclick', async () => {
        const best = pickNearestVariant(model.variants, cachedGrouped.activeLabel);
        if (best && !best.disabled) {
          await confirmVariantSelection(best.label);
        }
      });

      otherBar.appendChild(pill);
    }
  }

  function getDisplayedTarget() {
    if (hoveredTarget) return hoveredTarget;
    if (lockedTarget) return lockedTarget;
    return getDefaultTarget();
  }

  function getDisplayedModelGroup(target) {
    if (!target) return null;
    if (target.kind === 'element') {
      return cachedGrouped.bySymbol ? cachedGrouped.bySymbol[target.symbol] || null : null;
    }
    if (target.kind === 'other') {
      return (cachedGrouped.otherModels || []).find((m) => m.baseName === target.baseName) || null;
    }
    return null;
  }

  function renderBanner() {
    if (!els) return;
    const target = getDisplayedTarget();
    const { badge, infoTitle, infoTag, infoQuota, infoDesc, actions } = els;

    badge.textContent = '';
    badge.style.background = '';
    badge.style.color = '';
    actions.textContent = '';
    infoQuota.setAttribute('hidden', '');
    infoQuota.className = 'pt-info-quota';

    let group = null;

    if (target.kind === 'element') {
      const el = elementBySymbol.get(target.symbol);
      group = cachedGrouped.bySymbol ? cachedGrouped.bySymbol[target.symbol] : null;
      const accentMeta = ELEMENT_ACCENTS ? ELEMENT_ACCENTS[target.symbol] : null;
      const isHighlighted = Boolean((group && group.variants.length > 0) || (accentMeta && accentMeta.easterEgg));

      if (el) {
        const bz = document.createElement('span');
        bz.className = 'pt-badge-z';
        bz.textContent = String(el.z);

        const bsym = document.createElement('span');
        bsym.className = 'pt-badge-sym';
        bsym.textContent = el.symbol;

        const bmass = document.createElement('span');
        bmass.className = 'pt-badge-mass';
        bmass.textContent = String(el.mass || '');

        badge.append(bz, bsym, bmass);

        if (isHighlighted) {
          const accent = getAccentForSymbol(el.symbol);
          badge.style.background = accent.bg;
          badge.style.color = accent.fg;
        }

        if (group && group.variants.length > 0) {
          const accent = getAccentForSymbol(el.symbol);
          const copy = typeof getElementModelCopy === 'function' ? getElementModelCopy(el.symbol, currentLang) : null;
          infoTitle.textContent = group.baseName || el.name;
          infoTag.textContent = \`\${el.z} \${el.symbol} · \${(copy && copy.label) || accent.labelZh || el.tag}\`;
          infoDesc.textContent = (copy && copy.desc) || group.description || accent.subtitle || el.trivia || '';
        } else if (accentMeta && accentMeta.easterEgg) {
          const copy = typeof getElementModelCopy === 'function' ? getElementModelCopy(el.symbol, currentLang) : null;
          infoTitle.textContent = el.name;
          infoTag.textContent = (copy && copy.label) || el.tag || \`\${el.z} · \${el.symbol}\`;
          infoDesc.textContent = (copy && copy.desc) || el.trivia || '';
        } else {
          infoTitle.textContent = el.name;
          infoTag.textContent = el.tag || \`\${el.z} · \${el.symbol}\`;
          infoDesc.textContent = el.trivia || '';
        }
      }
    } else if (target.kind === 'other') {
      const t = uiText();
      group = (cachedGrouped.otherModels || []).find((m) => m.baseName === target.baseName) || null;
      const meta = typeof getOtherModelMeta === 'function' ? getOtherModelMeta(target.baseName, currentLang) : null;
      const mono = document.createElement('span');
      mono.className = 'pt-badge-mono';
      mono.textContent = (meta && meta.badge) || makeMonogram(target.baseName);
      badge.appendChild(mono);
      if (meta && meta.bg) {
        badge.style.background = meta.bg;
        badge.style.color = meta.fg || '#1E1F20';
      }

      infoTitle.textContent = target.baseName;
      const tierCountTag = group && group.variants.length > 1
        ? t.tiersCount(group.variants.length)
        : t.fixedTier;
      infoTag.textContent = meta && meta.shortTag
        ? \`\${meta.vendor} · \${meta.shortTag} · \${tierCountTag}\`
        : tierCountTag;
      infoDesc.textContent = (meta && meta.desc) || (group && group.description) || t.externalFallbackDesc;
    }

    if (group && Array.isArray(group.variants) && group.variants.length > 0) {
      const t = uiText();
      const quotaEntry = findQuotaForModel(group.baseName, group.variants);
      if (quotaEntry && typeof quotaEntry.remainingFraction === 'number') {
        const pct = Math.max(0, Math.min(100, Math.round(quotaEntry.remainingFraction * 100)));
        const dur = typeof formatResetDuration === 'function'
          ? formatResetDuration(quotaEntry.fiveResetSeconds ?? quotaEntry.resetTimeSeconds, currentLang)
          : '';
        infoQuota.textContent = dur ? \`\${t.quotaLeft(pct)} · \${dur}\` : t.quotaLeft(pct);
        infoQuota.removeAttribute('hidden');
        if (pct <= 15) {
          infoQuota.classList.add('is-critical');
        } else if (pct <= 40) {
          infoQuota.classList.add('is-low');
        }
      }

      actions.removeAttribute('hidden');
      if (group.variants.length === 1) {
        const only = group.variants[0];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pt-tier-btn';
        const isSelected = Boolean(only.selected || only.label === cachedGrouped.activeLabel);
        if (isSelected) btn.classList.add('is-selected');
        btn.disabled = Boolean(only.disabled);
        btn.textContent = isSelected ? t.activeNow : t.useModel;
        btn.addEventListener('click', async () => {
          if (!only.disabled) {
            await confirmVariantSelection(only.label);
          }
        });
        actions.appendChild(btn);
      } else {
        for (const variant of group.variants) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pt-tier-btn';
          const isSelected = Boolean(variant.selected || variant.label === cachedGrouped.activeLabel);
          if (isSelected) btn.classList.add('is-selected');
          btn.disabled = Boolean(variant.disabled);
          btn.textContent = variant.tier || variant.label;
          btn.addEventListener('click', async () => {
            if (!variant.disabled) {
              await confirmVariantSelection(variant.label);
            }
          });
          actions.appendChild(btn);
        }
      }
    } else {
      actions.setAttribute('hidden', '');
    }
  }

  async function confirmVariantSelection(label) {
    closeModal();
    await selectModelInHost(label);
  }

  async function openModal(preferredTrigger) {
    if (disposed) return;
    const trigger = preferredTrigger || findTriggerButton();
    if (trigger) {
      lastTriggerEl = trigger;
    }

    ensureShadowUI();
    usageViewOpen = false;
    els.usageView.setAttribute('hidden', '');
    els.tableView.removeAttribute('hidden');
    syncHostTheme();
    applyHeaderLang();
    modalOpen = true;
    lockedByUser = false;
    hoveredTarget = null;

    const adapter = window.__geminiPeriodicHostAdapter;
    let resolvedSync = false;
    if (!adapter && trigger) {
      const syncCatalog = readCatalogFromReactContext(trigger);
      if (Array.isArray(syncCatalog) && syncCatalog.length > 0) {
        cachedCatalog = syncCatalog;
        resolvedSync = true;
      }
    }

    if (cachedCatalog.length > 0) {
      cachedGrouped = groupCatalogModels(cachedCatalog);
      lockedTarget = getDefaultTarget();
    } else {
      lockedTarget = { kind: 'element', symbol: 'Ne' };
    }
    renderUsageButton();
    renderGrid();
    renderOtherBar();
    renderBanner();

    els.backdrop.removeAttribute('hidden');
    requestQuota();

    if (!adapter && queryMenuItems().length > 0) {
      const releaseHide = acquireHideMenuStyle();
      try {
        await closeNativeMenuQuietly(trigger);
      } finally {
        releaseHide();
      }
    }

    if (resolvedSync) {
      return;
    }

    const freshCatalog = await probeNativeMenu(trigger);
    if (!disposed && modalOpen && Array.isArray(freshCatalog)) {
      cachedGrouped = groupCatalogModels(freshCatalog);
      if (!lockedByUser) {
        lockedTarget = getDefaultTarget();
      }
      renderUsageButton();
      renderGrid();
      renderOtherBar();
      renderBanner();
      if (usageViewOpen) renderUsageView();
    }
  }

  function closeModal() {
    if (!els) return;
    modalOpen = false;
    hoveredTarget = null;
    lockedByUser = false;
    els.backdrop.setAttribute('hidden', '');
  }

  function isUnmodifiedPrimaryPointer(event) {
    if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) {
      return false;
    }
    if (typeof event.button === 'number' && event.button !== 0) {
      return false;
    }
    return true;
  }

  function onWindowPointerDown(event) {
    if (disposed || bypassNativeOnce) return;
    if (isEventInsideOverlay(event)) return;
    if (!isUnmodifiedPrimaryPointer(event)) return;
    const trigger = findTriggerFromEvent(event);
    if (!trigger) return;
    lastTriggerEl = trigger;
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function onWindowMouseDown(event) {
    if (disposed || bypassNativeOnce) return;
    if (isEventInsideOverlay(event)) return;
    if (!isUnmodifiedPrimaryPointer(event)) return;
    const trigger = findTriggerFromEvent(event);
    if (!trigger) return;
    lastTriggerEl = trigger;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function onWindowPointerUp(event) {
    if (disposed || bypassNativeOnce) return;
    if (isEventInsideOverlay(event)) return;
    if (!isUnmodifiedPrimaryPointer(event)) return;
    const trigger = findTriggerFromEvent(event);
    if (!trigger) return;
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function onWindowMouseUp(event) {
    if (disposed || bypassNativeOnce) return;
    if (isEventInsideOverlay(event)) return;
    if (!isUnmodifiedPrimaryPointer(event)) return;
    const trigger = findTriggerFromEvent(event);
    if (!trigger) return;
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function onWindowClick(event) {
    if (disposed) return;
    if (bypassNativeOnce) return;
    if (isEventInsideOverlay(event)) return;
    if (!isUnmodifiedPrimaryPointer(event)) return;
    const trigger = findTriggerFromEvent(event);
    if (!trigger) return;
    lastTriggerEl = trigger;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    if (modalOpen) {
      closeModal();
    } else {
      openModal(trigger);
    }
  }

  function onWindowContextMenu(event) {
    if (disposed) return;
    if (isEventInsideOverlay(event)) return;
    const trigger = findTriggerFromEvent(event);
    if (!trigger) return;
    lastTriggerEl = trigger;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    if (modalOpen) closeModal();
    openNativeMenu(trigger);
  }

  function onWindowKeyDown(event) {
    if (disposed || suppressInternalEscape) return;

    if (!modalOpen) {
      if (bypassNativeOnce || isEventInsideOverlay(event)) return;
      if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'ArrowDown') return;
      const trigger = findTriggerFromEvent(event);
      if (!trigger) return;
      lastTriggerEl = trigger;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      openModal(trigger);
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (usageViewOpen) {
        setUsageViewOpen(false);
      } else {
        closeModal();
      }
      return;
    }

    if (usageViewOpen) return;

    if (event.key === 'Enter') {
      const focusedEl = shadow ? shadow.activeElement : null;
      if (
        focusedEl &&
        typeof focusedEl.matches === 'function' &&
        focusedEl.matches('.pt-close-btn, .pt-native-btn, .pt-lang-btn, .pt-usage-btn, .pt-tier-btn')
      ) {
        return;
      }
      const target = getDisplayedTarget();
      const group = getDisplayedModelGroup(target);
      if (group && Array.isArray(group.variants) && group.variants.length > 0) {
        event.preventDefault();
        const best = pickNearestVariant(group.variants, cachedGrouped.activeLabel);
        if (best && !best.disabled) {
          confirmVariantSelection(best.label);
        }
      }
      return;
    }

    if (!event.metaKey && !event.ctrlKey && !event.altKey && event.key >= '1' && event.key <= '4') {
      const idx = Number(event.key) - 1;
      const target = getDisplayedTarget();
      const group = getDisplayedModelGroup(target);
      if (group && Array.isArray(group.variants) && group.variants[idx]) {
        const chosen = group.variants[idx];
        if (!chosen.disabled) {
          event.preventDefault();
          confirmVariantSelection(chosen.label);
        }
      }
    }
  }

  window.addEventListener('pointerdown', onWindowPointerDown, true);
  window.addEventListener('mousedown', onWindowMouseDown, true);
  window.addEventListener('pointerup', onWindowPointerUp, true);
  window.addEventListener('mouseup', onWindowMouseUp, true);
  window.addEventListener('click', onWindowClick, true);
  window.addEventListener('contextmenu', onWindowContextMenu, true);
  window.addEventListener('keydown', onWindowKeyDown, true);

  try {
    if (typeof window.matchMedia === 'function') {
      themeMediaQuery = window.matchMedia('(prefers-color-scheme: light)');
      if (typeof themeMediaQuery.addEventListener === 'function') {
        themeMediaQuery.addEventListener('change', onThemeMediaChange);
      }
    }
    if (typeof MutationObserver === 'function') {
      themeObserver = new MutationObserver(() => {
        if (!disposed && modalOpen) syncHostTheme();
      });
      const attrFilter = ['class', 'data-theme', 'data-color-scheme', 'data-color-mode', 'style'];
      if (document.documentElement) {
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: attrFilter });
      }
      if (document.body) {
        themeObserver.observe(document.body, { attributes: true, attributeFilter: attrFilter });
      }
    }
  } catch (_) {}

  window.__geminiPeriodicResolve = function (reqId, result) {
    const entry = pendingRequests.get(reqId);
    if (!entry) return;
    clearTimeout(entry.timer);
    pendingRequests.delete(reqId);
    entry.resolve(result);
  };

  window.__geminiPeriodicOpen = openModal;

  window.__geminiPeriodicDispose = function () {
    disposed = true;
    modalOpen = false;
    lastTriggerEl = null;
    hideMenuStyleDepth = 0;
    if (hideMenuObserver) {
      try { hideMenuObserver.disconnect(); } catch (_) {}
      hideMenuObserver = null;
    }
    clearHiddenProbeNodes();
    removeHideMenuStyle();

    window.removeEventListener('pointerdown', onWindowPointerDown, true);
    window.removeEventListener('mousedown', onWindowMouseDown, true);
    window.removeEventListener('pointerup', onWindowPointerUp, true);
    window.removeEventListener('mouseup', onWindowMouseUp, true);
    window.removeEventListener('click', onWindowClick, true);
    window.removeEventListener('contextmenu', onWindowContextMenu, true);
    window.removeEventListener('keydown', onWindowKeyDown, true);

    if (themeObserver) {
      try { themeObserver.disconnect(); } catch (_) {}
      themeObserver = null;
    }
    if (themeMediaQuery && typeof themeMediaQuery.removeEventListener === 'function') {
      try { themeMediaQuery.removeEventListener('change', onThemeMediaChange); } catch (_) {}
      themeMediaQuery = null;
    }

    for (const [, entry] of pendingRequests) {
      clearTimeout(entry.timer);
      entry.resolve(null);
    }
    pendingRequests.clear();

    if (host) {
      host.remove();
      host = null;
      shadow = null;
      els = null;
    }

    const leftoverHosts = document.querySelectorAll(\`[\${PT_HOST_ATTR}="1"]\`);
    for (const node of leftoverHosts) {
      node.remove();
    }

    window.__geminiPeriodicInstalled = false;
    try {
      delete window.__geminiPeriodicResolve;
      delete window.__geminiPeriodicOpen;
      delete window.__geminiPeriodicDispose;
    } catch (_) {
      window.__geminiPeriodicResolve = undefined;
      window.__geminiPeriodicOpen = undefined;
      window.__geminiPeriodicDispose = undefined;
    }
  };

  window.__geminiPeriodicInstalled = true;
})();
`;
}
