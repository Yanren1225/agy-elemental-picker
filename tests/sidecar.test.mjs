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
