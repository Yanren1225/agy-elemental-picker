import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_ACTIVE_ACCENT,
  ELEMENT_ACCENTS,
  ELEMENTS,
  SUPPORTED_LANGS,
  TIER_ORDER,
  formatResetDuration,
  getElementModelCopy,
  getOtherModelMeta,
  getUiStrings,
  groupCatalogModels,
  isNonModelMenuAction,
  matchElementForModelLabel,
  normalizeLang
} from '../sidecars/periodic_table/elements.js';

describe('ELEMENTS dataset', () => {
  it('contains all 118 elements ordered 1..118 with unique symbols and grid coordinates', () => {
    assert.equal(ELEMENTS.length, 118);

    const seenZ = new Set();
    const seenSymbols = new Set();
    const seenCoords = new Set();
    const allowedRows = new Set([1, 2, 3, 4, 5, 6, 7, 9, 10]);

    ELEMENTS.forEach((el, idx) => {
      assert.equal(el.z, idx + 1);
      assert.equal(seenZ.has(el.z), false);
      seenZ.add(el.z);

      assert.equal(typeof el.symbol, 'string');
      assert.ok(el.symbol.length >= 1 && el.symbol.length <= 2);
      assert.equal(seenSymbols.has(el.symbol), false, `duplicate symbol: ${el.symbol}`);
      seenSymbols.add(el.symbol);

      assert.equal(typeof el.name, 'string');
      assert.ok(el.name.length > 0);
      assert.equal(typeof el.mass, 'string');
      assert.ok(el.mass.length > 0);
      assert.equal(typeof el.category, 'string');
      assert.ok(el.category.length > 0);
      assert.equal(typeof el.tag, 'string');
      assert.ok(el.tag.length > 0);
      assert.equal(typeof el.trivia, 'string');
      assert.ok(el.trivia.length > 0);

      assert.ok(allowedRows.has(el.row), `unexpected row ${el.row} for ${el.symbol}`);
      assert.ok(el.col >= 1 && el.col <= 18, `unexpected col ${el.col} for ${el.symbol}`);

      if (el.z >= 57 && el.z <= 71) {
        assert.equal(el.row, 9);
        assert.ok(el.col >= 4 && el.col <= 18);
      }
      if (el.z >= 89 && el.z <= 103) {
        assert.equal(el.row, 10);
        assert.ok(el.col >= 4 && el.col <= 18);
      }

      const coord = `${el.row},${el.col}`;
      assert.equal(seenCoords.has(coord), false, `duplicate coordinate ${coord}`);
      seenCoords.add(coord);
    });
  });

  it('preserves exact tags, trivia, and accent metadata for Al, K, and Gemini 4 elements', () => {
    const al = ELEMENTS.find((el) => el.z === 13);
    assert.ok(al);
    assert.equal(al.symbol, 'Al');
    assert.equal(al.tag, 'Soda cans · Al');
    assert.equal(
      al.trivia,
      'Once pricier than gold — 19th-century royalty served VIPs on aluminum.'
    );

    const k = ELEMENTS.find((el) => el.z === 19);
    assert.ok(k);
    assert.equal(k.symbol, 'K');
    assert.equal(k.tag, 'Nano Banana · K');
    assert.equal(
      k.trivia,
      "Bananas are rich in potassium — Google's playful Nano Banana easter egg."
    );

    for (const key of ['H', 'C', 'Ne', 'Ar', 'K']) {
      assert.ok(ELEMENT_ACCENTS[key], `missing accent for ${key}`);
      assert.equal(typeof ELEMENT_ACCENTS[key].bg, 'string');
      assert.equal(typeof ELEMENT_ACCENTS[key].fg, 'string');
      assert.equal(typeof ELEMENT_ACCENTS[key].shape, 'string');
    }
    assert.equal(ELEMENT_ACCENTS.K.easterEgg, true);
    assert.equal(typeof DEFAULT_ACTIVE_ACCENT.bg, 'string');
    assert.deepEqual(TIER_ORDER, ['Low', 'Medium', 'High', 'XHigh']);
  });
});

describe('matchElementForModelLabel', () => {
  it('matches Gemini element models and rejects non-element models', () => {
    assert.deepEqual(matchElementForModelLabel('Gemini 4 Hydrogen (Low)'), {
      symbol: 'H',
      baseName: 'Gemini 4 Hydrogen',
      tier: 'Low'
    });
    assert.deepEqual(matchElementForModelLabel('Gemini 4 Carbon (Medium)'), {
      symbol: 'C',
      baseName: 'Gemini 4 Carbon',
      tier: 'Medium'
    });
    assert.deepEqual(matchElementForModelLabel('Gemini 4 Neon (High)'), {
      symbol: 'Ne',
      baseName: 'Gemini 4 Neon',
      tier: 'High'
    });
    assert.deepEqual(matchElementForModelLabel('Gemini 4 Argon (XHigh)'), {
      symbol: 'Ar',
      baseName: 'Gemini 4 Argon',
      tier: 'XHigh'
    });
    assert.deepEqual(matchElementForModelLabel('Gemini 4 Helium (High)'), {
      symbol: 'He',
      baseName: 'Gemini 4 Helium',
      tier: 'High'
    });

    const orchestrator = matchElementForModelLabel('Orchestrator (Neon)');
    assert.equal(orchestrator.symbol, null);

    const flash = matchElementForModelLabel('Gemini 3.8 Flash (High)');
    assert.equal(flash.symbol, null);
    assert.equal(flash.tier, 'High');

    const claude = matchElementForModelLabel('Claude Opus 5.5 (High)');
    assert.equal(claude.symbol, null);
    assert.equal(claude.tier, 'High');

    const gpt = matchElementForModelLabel('GPT-OSS 120B (Medium)');
    assert.equal(gpt.symbol, null);
    assert.equal(gpt.tier, 'Medium');
  });
});

describe('groupCatalogModels', () => {
  it('sorts variants by Low < Medium < High < XHigh and tracks activeLabel', () => {
    const grouped = groupCatalogModels([
      { label: 'Gemini 4 Neon (XHigh)', index: 0 },
      { label: 'Gemini 4 Neon (Low)', index: 1 },
      { label: 'Orchestrator (Neon)', description: 'Multi-agent coordinator', index: 2 },
      { label: 'Gemini 4 Neon (High)', selected: true, index: 3 },
      { label: 'Gemini 4 Neon (Medium)', index: 4 },
      { label: 'Claude Opus 5.5 (High)', index: 5 },
      { label: 'GPT-OSS 120B (Medium)', index: 6 },
      { label: 'View Usage', index: 7 },
      { label: 'Best of N', index: 8 }
    ]);

    assert.equal(grouped.activeLabel, 'Gemini 4 Neon (High)');
    assert.ok(grouped.bySymbol.Ne);
    assert.deepEqual(
      grouped.bySymbol.Ne.variants.map((v) => v.tier),
      ['Low', 'Medium', 'High', 'XHigh']
    );
    assert.equal(grouped.bySymbol.Ne.variants[2].selected, true);

    assert.deepEqual(
      grouped.otherModels.map((m) => m.baseName),
      ['Orchestrator (Neon)', 'Claude Opus 5.5', 'GPT-OSS 120B']
    );
    assert.deepEqual(
      grouped.menuActions.map((a) => a.label),
      ['View Usage', 'Best of N']
    );
    assert.equal(isNonModelMenuAction('View Usage'), true);
    assert.equal(isNonModelMenuAction('Claude Opus 5.5 (High)'), false);
    assert.ok(formatResetDuration(11520, 'zh-CN').includes('3h'));
    assert.ok(formatResetDuration(11520, 'en').includes('3h'));
    assert.ok(formatResetDuration(11520, 'ja').includes('3時間'));
  });
});

describe('i18n localization helpers', () => {
  it('normalizes locales and returns complete localized strings and model metadata across all 4 languages', () => {
    assert.deepEqual(SUPPORTED_LANGS, ['zh-CN', 'zh-TW', 'en', 'ja']);
    assert.equal(normalizeLang('zh-Hant-TW'), 'zh-TW');
    assert.equal(normalizeLang('zh-HK'), 'zh-TW');
    assert.equal(normalizeLang('zh-CN'), 'zh-CN');
    assert.equal(normalizeLang('ja-JP'), 'ja');
    assert.equal(normalizeLang('en-US'), 'en');
    assert.equal(normalizeLang('fr-FR'), 'en');

    for (const lang of SUPPORTED_LANGS) {
      const ui = getUiStrings(lang);
      assert.ok(ui.langLabel && ui.nativeMenu && ui.close);
      assert.ok(ui.quotaLeft(92).includes('92'));
      assert.ok(ui.tiersCount(4).includes('4'));

      for (const sym of ['H', 'C', 'Ne', 'Ar', 'K', 'He']) {
        const copy = getElementModelCopy(sym, lang);
        assert.ok(copy.label && copy.desc);
      }

      for (const name of ['Orchestrator (Neon)', 'Gemini 3.8 Flash', 'Claude Opus 5.5', 'Claude Sonnet 5.5', 'GPT-OSS 120B', 'Custom Model']) {
        const meta = getOtherModelMeta(name, lang);
        assert.ok(meta.shortTag && meta.desc);
      }
    }
  });
});
