import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import {
  BINDING,
  buildInjectedScript,
  isValidTarget,
  parsePortFileContent,
  parseQuotaSummary,
  resolveCandidatePortFiles
} from '../sidecars/periodic_table/main.mjs';
import { buildOverlayScript } from '../sidecars/periodic_table/overlay.js';

describe('resolveCandidatePortFiles', () => {
  it('returns platform-specific DevToolsActivePort paths for darwin, win32, and linux', () => {
    const darwinPaths = resolveCandidatePortFiles('darwin', {}, '/Users/alice');
    assert.ok(
      darwinPaths.includes('/Users/alice/Library/Application Support/Antigravity/DevToolsActivePort')
    );
    assert.ok(darwinPaths.every((p) => typeof p === 'string' && p.length > 0));

    const winPaths = resolveCandidatePortFiles(
      'win32',
      {
        APPDATA: 'C:\\Users\\alice\\AppData\\Roaming',
        LOCALAPPDATA: 'C:\\Users\\alice\\AppData\\Local'
      },
      'C:\\Users\\alice'
    );
    assert.ok(winPaths.includes('C:\\Users\\alice\\AppData\\Roaming\\Antigravity\\DevToolsActivePort'));
    assert.ok(winPaths.includes('C:\\Users\\alice\\AppData\\Local\\Antigravity\\DevToolsActivePort'));
    assert.ok(winPaths.every((p) => typeof p === 'string' && p.length > 0));

    const linuxPaths = resolveCandidatePortFiles('linux', {}, '/home/alice');
    assert.ok(linuxPaths.includes('/home/alice/.config/Antigravity/DevToolsActivePort'));
    assert.ok(linuxPaths.every((p) => typeof p === 'string' && p.length > 0));
  });
});

describe('parsePortFileContent', () => {
  it('accepts valid first-line integer ports and rejects invalid inputs', () => {
    assert.equal(parsePortFileContent('9222\n/devtools/browser/abc'), 9222);
    assert.equal(parsePortFileContent('  65535 \r\n/devtools/browser/xyz'), 65535);
    assert.equal(parsePortFileContent('1'), 1);

    assert.equal(parsePortFileContent(''), null);
    assert.equal(parsePortFileContent('0\n/devtools/browser/abc'), null);
    assert.equal(parsePortFileContent('65536\n/devtools/browser/abc'), null);
    assert.equal(parsePortFileContent('-9222'), null);
    assert.equal(parsePortFileContent('9222px'), null);
    assert.equal(parsePortFileContent('not-a-port'), null);
    assert.equal(parsePortFileContent(null), null);
    assert.equal(parsePortFileContent(undefined), null);
  });
});

describe('isValidTarget', () => {
  it('accepts loopback Antigravity pages and rejects external hosts, devtools://, and mismatched ports', () => {
    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'http://127.0.0.1:41234/index.html',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/1'
        },
        9222
      ),
      true
    );

    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'https://localhost:41234/workbench',
          webSocketDebuggerUrl: 'ws://localhost:9222/devtools/page/2'
        },
        9222
      ),
      true
    );

    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'http://[::1]:41234/workbench',
          webSocketDebuggerUrl: 'ws://[::1]:9222/devtools/page/3'
        },
        9222
      ),
      true
    );

    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'https://example.com/',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/4'
        },
        9222
      ),
      false
    );

    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'http://127.0.0.1:41234/',
          webSocketDebuggerUrl: 'ws://192.168.1.50:9222/devtools/page/5'
        },
        9222
      ),
      false
    );

    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'devtools://devtools/bundled/inspector.html',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/6'
        },
        9222
      ),
      false
    );

    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'about:blank',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/7'
        },
        9222
      ),
      false
    );

    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'data:text/html,<h1>hi</h1>',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/8'
        },
        9222
      ),
      false
    );

    assert.equal(
      isValidTarget(
        {
          type: 'service_worker',
          url: 'http://127.0.0.1:41234/sw.js',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/9'
        },
        9222
      ),
      false
    );

    assert.equal(
      isValidTarget(
        {
          type: 'page',
          url: 'http://127.0.0.1:41234/',
          webSocketDebuggerUrl: 'ws://127.0.0.1:9223/devtools/page/10'
        },
        9222
      ),
      false
    );
  });
});

describe('parseQuotaSummary', () => {
  it('parses 5h and weekly buckets and maps models accurately', () => {
    const parsed = parseQuotaSummary({
      response: {
        groups: [
          {
            name: 'Gemini 4',
            description:
              'Usage pool\nModels within this group: Gemini 4 Neon, Gemini 4 Hydrogen, Gemini 4 Carbon',
            items: [
              { label: '5-hour window', remainingFraction: 0.92, resetTimeSeconds: 7200 },
              { label: 'Weekly window', remainingFraction: 0.8, resetTimeSeconds: 300000 }
            ]
          },
          {
            name: 'Partner Models',
            description: 'Models within this group: Claude Opus 5.5, GPT-OSS 120B',
            items: [{ label: 'Weekly limit', remainingFraction: 0.64, resetTimeSeconds: 172800 }]
          }
        ]
      }
    });

    assert.equal(parsed.ok, true);
    assert.equal(parsed.groups.length, 2);
    assert.ok(parsed.fetchedAt);

    assert.deepEqual(parsed.byModelBase['Gemini 4 Neon'], {
      name: 'Gemini 4 Neon',
      remainingFraction: 0.92,
      fiveFraction: 0.92,
      weeklyFraction: 0.8,
      resetTimeSeconds: 7200,
      fiveResetSeconds: 7200,
      weeklyResetSeconds: 300000
    });
    assert.deepEqual(parsed.byModelBase['Gemini 4 Hydrogen'], {
      name: 'Gemini 4 Hydrogen',
      remainingFraction: 0.92,
      fiveFraction: 0.92,
      weeklyFraction: 0.8,
      resetTimeSeconds: 7200,
      fiveResetSeconds: 7200,
      weeklyResetSeconds: 300000
    });
    assert.deepEqual(parsed.byModelBase['Claude Opus 5.5'], {
      name: 'Claude Opus 5.5',
      remainingFraction: 0.64,
      fiveFraction: null,
      weeklyFraction: 0.64,
      resetTimeSeconds: 172800,
      fiveResetSeconds: null,
      weeklyResetSeconds: 172800
    });
    assert.deepEqual(parsed.byModelBase['GPT-OSS 120B'], {
      name: 'GPT-OSS 120B',
      remainingFraction: 0.64,
      fiveFraction: null,
      weeklyFraction: 0.64,
      resetTimeSeconds: 172800,
      fiveResetSeconds: null,
      weeklyResetSeconds: 172800
    });

    assert.deepEqual(parseQuotaSummary(null), { ok: false, error: 'summary-unavailable' });
    assert.deepEqual(parseQuotaSummary({}), { ok: false, error: 'summary-unavailable' });
    assert.deepEqual(parseQuotaSummary({ groups: [] }), {
      ok: false,
      error: 'summary-unavailable'
    });
  });
});

describe('buildOverlayScript & buildInjectedScript', () => {
  it('generates syntactically valid JS containing required globals and title', () => {
    assert.equal(BINDING, '__geminiPeriodicCall');

    const minimalBundle = `
      export const ELEMENTS = [];
      export const ELEMENT_ACCENTS = {};
      export const DEFAULT_ACTIVE_ACCENT = {};
      export const TIER_ORDER = ['Low', 'Medium', 'High', 'XHigh'];
      export function matchElementForModelLabel() { return { symbol: null, baseName: '', tier: null }; }
      export function groupCatalogModels() { return { bySymbol: {}, otherModels: [], menuActions: [], activeLabel: null }; }
    `;
    const overlayCode = buildOverlayScript(minimalBundle, BINDING);
    assert.doesNotThrow(() => new vm.Script(overlayCode));
    assert.ok(overlayCode.includes('__geminiPeriodicInstalled'));
    assert.ok(overlayCode.includes('__geminiPeriodicDispose'));
    assert.ok(overlayCode.includes('Elemental Picker'));

    const fullCode = buildInjectedScript();
    assert.doesNotThrow(() => new vm.Script(fullCode));
    assert.ok(fullCode.includes('__geminiPeriodicInstalled'));
    assert.ok(fullCode.includes('__geminiPeriodicDispose'));
    assert.ok(fullCode.includes('Elemental Picker'));
  });
});

function createOverlayDomHarness() {
  class FakeEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.cancelable = Boolean(init.cancelable);
      this.button = typeof init.button === 'number' ? init.button : 0;
      this.shiftKey = Boolean(init.shiftKey);
      this.metaKey = Boolean(init.metaKey);
      this.ctrlKey = Boolean(init.ctrlKey);
      this.altKey = Boolean(init.altKey);
      this.key = init.key || '';
      this.code = init.code || '';
      this.target = null;
      this.defaultPrevented = false;
      this._stopped = false;
      this._immediateStopped = false;
      this._path = [];
    }
    preventDefault() {
      if (this.cancelable) this.defaultPrevented = true;
    }
    stopPropagation() {
      this._stopped = true;
    }
    stopImmediatePropagation() {
      this._stopped = true;
      this._immediateStopped = true;
    }
    composedPath() {
      return this._path.slice();
    }
  }

  class FakeTarget {
    constructor() {
      this._listeners = { capture: new Map(), bubble: new Map() };
    }
    addEventListener(type, fn, capture = false) {
      const bucket = capture ? this._listeners.capture : this._listeners.bubble;
      if (!bucket.has(type)) bucket.set(type, []);
      bucket.get(type).push(fn);
    }
    removeEventListener(type, fn, capture = false) {
      const bucket = capture ? this._listeners.capture : this._listeners.bubble;
      const list = bucket.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx !== -1) list.splice(idx, 1);
    }
    _invoke(type, event, capture) {
      const bucket = capture ? this._listeners.capture : this._listeners.bubble;
      const list = (bucket.get(type) || []).slice();
      for (const fn of list) {
        if (event._immediateStopped) break;
        fn(event);
      }
    }
  }

  class FakeNode extends FakeTarget {
    constructor(tagName, ownerDoc) {
      super();
      this.tagName = String(tagName || 'DIV').toUpperCase();
      this.nodeType = 1;
      this.ownerDocument = ownerDoc;
      this.parentNode = null;
      this.parentElement = null;
      this.children = [];
      this.attrs = new Map();
      this.dataset = {};
      this.style = {
        setProperty() {}
      };
      this.className = '';
      this.textContent = '';
      this.innerText = '';
      this.disabled = false;
      this.classList = {
        add: (...cls) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          for (const c of cls) set.add(c);
          this.className = Array.from(set).join(' ');
        },
        toggle: (c, force) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          if (force === undefined ? set.has(c) : !force) set.delete(c);
          else set.add(c);
          this.className = Array.from(set).join(' ');
        }
      };
      this.shadowRoot = null;
    }
    get isConnected() {
      let cur = this;
      while (cur) {
        if (cur === this.ownerDocument.documentElement) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    setAttribute(name, value) {
      this.attrs.set(name, String(value));
    }
    getAttribute(name) {
      return this.attrs.has(name) ? this.attrs.get(name) : null;
    }
    hasAttribute(name) {
      return this.attrs.has(name);
    }
    removeAttribute(name) {
      this.attrs.delete(name);
    }
    appendChild(child) {
      if (child.parentNode && Array.isArray(child.parentNode.children)) {
        const idx = child.parentNode.children.indexOf(child);
        if (idx !== -1) child.parentNode.children.splice(idx, 1);
      }
      child.parentNode = this;
      child.parentElement = this.nodeType === 1 ? this : null;
      this.children.push(child);
      return child;
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    }
    remove() {
      if (this.parentNode && Array.isArray(this.parentNode.children)) {
        const idx = this.parentNode.children.indexOf(this);
        if (idx !== -1) this.parentNode.children.splice(idx, 1);
      }
      this.parentNode = null;
      this.parentElement = null;
    }
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode || cur.host || null;
      }
      return false;
    }
    matches(selector) {
      return selector.split(',').some((part) => {
        const s = part.trim();
        if (s === 'button') return this.tagName === 'BUTTON';
        if (s === '[role="button"]') return this.getAttribute('role') === 'button';
        const attrMatch = s.match(/^([a-z]+)?\[([^=\]]+)(?:="([^"]*)")?\]$/i);
        if (attrMatch) {
          const [, tag, attr, val] = attrMatch;
          if (tag && this.tagName !== tag.toUpperCase()) return false;
          if (val !== undefined) return this.getAttribute(attr) === val;
          return this.hasAttribute(attr);
        }
        return false;
      });
    }
    querySelectorAll(selector) {
      const results = [];
      const walk = (node) => {
        for (const child of node.children) {
          if (child.matches(selector)) results.push(child);
          walk(child);
        }
      };
      walk(this);
      return results;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
    attachShadow() {
      const root = new FakeNode('#shadow-root', this.ownerDocument);
      root.nodeType = 11;
      root.host = this;
      root.activeElement = null;
      this.shadowRoot = root;
      return root;
    }
    dispatchEvent(event) {
      const path = [];
      let cur = this;
      while (cur) {
        path.push(cur);
        cur = cur.parentNode || cur.host || null;
      }
      path.push(this.ownerDocument, this.ownerDocument.defaultView);
      event.target = this;
      event._path = path;

      for (let i = path.length - 1; i >= 1; i -= 1) {
        if (event._stopped) break;
        path[i]._invoke(event.type, event, true);
      }
      if (!event._stopped) {
        this._invoke(event.type, event, true);
        if (!event._immediateStopped) {
          this._invoke(event.type, event, false);
        }
      }
      if (event.bubbles) {
        for (let i = 1; i < path.length; i += 1) {
          if (event._stopped) break;
          path[i]._invoke(event.type, event, false);
        }
      }
      return !event.defaultPrevented;
    }
    click() {
      this.dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    }
  }

  class FakeDocument extends FakeTarget {
    constructor(win) {
      super();
      this.defaultView = win;
      this.documentElement = new FakeNode('html', this);
      this.head = new FakeNode('head', this);
      this.body = new FakeNode('body', this);
      this.documentElement.append(this.head, this.body);
      this.activeElement = this.body;
    }
    createElement(tag) {
      return new FakeNode(tag, this);
    }
    querySelectorAll(selector) {
      return this.documentElement.querySelectorAll(selector);
    }
    querySelector(selector) {
      return this.documentElement.querySelector(selector);
    }
    dispatchEvent(event) {
      event.target = this;
      event._path = [this, this.defaultView];
      this.defaultView._invoke(event.type, event, true);
      if (!event._stopped) {
        this._invoke(event.type, event, true);
        if (!event._immediateStopped) this._invoke(event.type, event, false);
      }
      if (event.bubbles && !event._stopped) {
        this.defaultView._invoke(event.type, event, false);
      }
      return !event.defaultPrevented;
    }
  }

  const win = new FakeTarget();
  const doc = new FakeDocument(win);
  win.document = doc;
  win.window = win;
  win.Node = FakeNode;
  win.Element = FakeNode;
  win.PointerEvent = FakeEvent;
  win.MouseEvent = FakeEvent;
  win.KeyboardEvent = FakeEvent;
  win.performance = { now: () => Date.now() };
  win.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  win.setTimeout = setTimeout;
  win.clearTimeout = clearTimeout;
  win.navigator = { language: 'zh-CN' };

  return { win, doc, FakeEvent };
}

describe('overlay trigger interception (zero native popup flash)', () => {
  it('blocks pointerdown, mousedown, pointerup, mouseup, and click before document capture and trigger handlers', () => {
    const { win, doc, FakeEvent } = createOverlayDomHarness();

    const trigger1 = doc.createElement('button');
    trigger1.setAttribute('data-testid', 'model-selector-trigger');
    const trigger2 = doc.createElement('button');
    trigger2.setAttribute('data-testid', 'model-selector-trigger');
    const labelSpan = doc.createElement('span');
    trigger2.appendChild(labelSpan);
    doc.body.append(trigger1, trigger2);

    const modelCtx = {
      modelOptions: [
        { label: 'Gemini 4 Neon (High)', value: 'neon-high' },
        { label: 'Gemini 4 Hydrogen (Low)', value: 'h-low' }
      ],
      selectedModel: { label: 'Gemini 4 Neon (High)', value: 'neon-high' },
      setSelectedModel() {}
    };
    const reactFiber = {
      memoizedProps: {},
      dependencies: { firstContext: { context: { _currentValue: modelCtx }, next: null } },
      return: null
    };
    trigger1['__reactFiber$test'] = reactFiber;
    trigger2['__reactFiber$test'] = reactFiber;

    const nativeEvents = [];
    // Simulate host listeners registered BEFORE the overlay script is injected
    for (const evType of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      doc.addEventListener(evType, () => nativeEvents.push(`doc-capture:${evType}`), true);
      trigger1.addEventListener(evType, () => nativeEvents.push(`t1:${evType}`));
      trigger2.addEventListener(evType, () => nativeEvents.push(`t2:${evType}`));
    }
    trigger2.addEventListener('keydown', () => nativeEvents.push('t2:keydown'));

    const script = buildInjectedScript();
    vm.runInNewContext(script, win);

    // Click second trigger via child span with full browser pointer/mouse sequence
    for (const evType of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      labelSpan.dispatchEvent(new FakeEvent(evType, { bubbles: true, cancelable: true, button: 0 }));
    }

    assert.deepEqual(nativeEvents, [], 'no native popup handler should fire on unmodified left-click');
    const overlayHost = doc.querySelector('[data-gemini-periodic-overlay="1"]');
    assert.ok(overlayHost, 'overlay host should be mounted');
    const backdrop = overlayHost.shadowRoot.children.find((c) => c.className.includes('pt-backdrop'));
    assert.equal(backdrop.hasAttribute('hidden'), false, 'Elemental Picker modal should be open');

    // Close via Escape, then verify keyboard Enter on focused trigger also suppresses native handler
    doc.dispatchEvent(new FakeEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    assert.equal(backdrop.hasAttribute('hidden'), true);

    trigger2.dispatchEvent(new FakeEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    assert.deepEqual(nativeEvents, [], 'keyboard Enter on trigger should not fire native handler');
    assert.equal(backdrop.hasAttribute('hidden'), false);

    // Shift + Click must still reach native host handlers
    doc.dispatchEvent(new FakeEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    trigger1.dispatchEvent(new FakeEvent('mousedown', { bubbles: true, cancelable: true, button: 0, shiftKey: true }));
    trigger1.dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true, button: 0, shiftKey: true }));
    assert.ok(nativeEvents.includes('t1:mousedown'));
    assert.ok(nativeEvents.includes('t1:click'));

    // Right-click (contextmenu) should open native menu directly
    nativeEvents.length = 0;
    trigger2.dispatchEvent(new FakeEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
    assert.ok(nativeEvents.includes('t2:click'), 'contextmenu should invoke native menu');

    // Dispose removes all window listeners so normal clicks return to host
    nativeEvents.length = 0;
    win.__geminiPeriodicDispose();
    trigger1.dispatchEvent(new FakeEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    trigger1.dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    assert.ok(nativeEvents.includes('t1:mousedown'));
    assert.ok(nativeEvents.includes('t1:click'));
  });

  it('keeps hide stylesheet active throughout async fallback probe and avoids double-toggling on Escape', async () => {
    const { win, doc, FakeEvent } = createOverlayDomHarness();

    const trigger = doc.createElement('button');
    trigger.setAttribute('data-testid', 'model-selector-trigger');
    doc.body.appendChild(trigger);

    let menuOpenCount = 0;
    let hideStylePresentOnOpen = false;
    let hideStylePresentOnEsc = false;
    let nativeMenu = null;

    trigger.addEventListener('click', () => {
      menuOpenCount += 1;
      hideStylePresentOnOpen = Boolean(doc.querySelector('style[data-gemini-periodic-hide="1"]'));
      if (!nativeMenu) {
        nativeMenu = doc.createElement('div');
        nativeMenu.setAttribute('role', 'menu');
        const item = doc.createElement('div');
        item.setAttribute('role', 'menuitem');
        item.textContent = 'Gemini 4 Neon (High)';
        item.setAttribute('aria-selected', 'true');
        nativeMenu.appendChild(item);
        doc.body.appendChild(nativeMenu);
      } else {
        nativeMenu.remove();
        nativeMenu = null;
      }
    });

    // Simulate async React close on Escape (unmounts on next microtask/timer, not synchronously)
    doc.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && nativeMenu) {
        hideStylePresentOnEsc = Boolean(doc.querySelector('style[data-gemini-periodic-hide="1"]'));
        const toClose = nativeMenu;
        setTimeout(() => {
          toClose.remove();
          if (nativeMenu === toClose) nativeMenu = null;
        }, 5);
      }
    });

    const script = buildInjectedScript();
    vm.runInNewContext(script, win);

    await win.__geminiPeriodicOpen(trigger);

    assert.equal(menuOpenCount, 1, 'fallback probe should open native menu once and not double-toggle after Escape');
    assert.equal(hideStylePresentOnOpen, true, 'hide CSS must be injected before probing native menu');
    assert.equal(hideStylePresentOnEsc, true, 'hide CSS must remain active while native menu closes');
    assert.equal(nativeMenu, null, 'native menu should be closed after fallback probe');
    assert.equal(
      doc.querySelector('style[data-gemini-periodic-hide="1"]'),
      null,
      'hide CSS should be cleaned up once menu is closed'
    );

    win.__geminiPeriodicDispose();
  });
});
