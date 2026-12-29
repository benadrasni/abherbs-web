import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { inject, listEntryCount, notFoundHtml } = require('./generate_seo.js');
import { shouldSaveScrollOnLeave } from '../src/scrollRestore.mjs';

async function loadModules(paths) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const server = await createServer({
    root,
    configFile: fileURLToPath(new URL('../vite.config.mjs', import.meta.url)),
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'error',
  });
  const mods = {};
  for (const p of paths) {
    mods[p] = await server.ssrLoadModule(p);
  }
  return { mods, close: () => server.close() };
}

test('isKnownRoute distinguishes valid routes from unknown 404 paths', async () => {
  const { mods, close } = await loadModules(['/src/lib.js']);
  try {
    const { isKnownRoute, treePath } = mods['/src/lib.js'];
    assert.equal(treePath('', 'en'), '/tree/');
    assert.equal(treePath('Asteraceae', 'en'), '/tree/#Asteraceae');
    assert.equal(treePath('Asteraceae', 'de'), '/de/tree/#Asteraceae');
    const valid = [
      '/',
      '/de/',
      '/zh-hans/',
      '/about',
      '/about/',
      '/de/about/',
      '/zh-hans/identify/',
      '/families/',
      '/genera/',
      '/tree/',
      '/de/tree/',
      '/zh-hans/tree/',
      '/plant/Bellis%20perennis/',
      '/de/plant/Bellis%20perennis/',
      '/family/Asteraceae/',
      '/genus/Bellis/',
      '/list/Rostlina%20roku/',
      '/cs/list/Rostlina%20roku/',
      '/en',
      '/en/',
      '/en/about/',
      '/en/plant/Bellis%20perennis/',
    ];
    for (const p of valid) {
      assert.equal(isKnownRoute(p), true, `expected known: ${p}`);
    }
    const unknown = [
      '/help',
      '/help/',
      '/de/help/',
      '/bogus',
      '/bogus/',
      '/de/bogus',
      '/de/bogus/',
      '/zh-hans/bogus/',
      '/en/bogus',
      '/plant/',
      '/plant/a/b',
      '/list/',
      '/list/a/b',
      '/de/fr/',
    ];
    for (const p of unknown) {
      assert.equal(isKnownRoute(p), false, `expected unknown: ${p}`);
    }
  } finally {
    await close();
  }
});

test('404.html shell has noindex, no canonical or hreflang, and prefix head localization', () => {
  const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const html = notFoundHtml(template);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(html, /rel="canonical"/);
  assert.doesNotMatch(html, /hreflang=/);
  assert.doesNotMatch(html, /property="og:url"/);
  assert.match(html, /<title>Page not found\. — What's that flower\?<\/title>/);
  assert.match(html, /"de":\["de","ltr","Seite nicht gefunden\./);
  assert.match(html, /"ar":\["ar","rtl",/);
  assert.match(html, /"zh-hans":\["zh-Hans","ltr",/);

  const deHtml = notFoundHtml(template, 'de');
  assert.match(deHtml, /<html lang="de" dir="ltr">/);
  assert.match(deHtml, /<title>Seite nicht gefunden\. — /);
});

test('list SEO shells omit cross-language hreflang and listEntryCount counts species, states, and genera', () => {
  const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const html = inject(template, {
    lang: 'cs',
    parts: ['list', 'Rostlina roku'],
    url: 'https://whatsthatflower.com/cs/list/Rostlina%20roku/',
    title: 'Rostlina roku — Co je to za květinu?',
    description: 'Rostlina roku.',
    hreflang: false,
  });
  assert.match(html, /<link rel="canonical" href="https:\/\/whatsthatflower\.com\/cs\/list\/Rostlina%20roku\/">/);
  assert.doesNotMatch(html, /hreflang=/);

  const headersById = { 1: { id: 1, name: 'Bellis perennis' }, 2: { id: 2, name: 'Rosa canina' } };
  assert.equal(listEntryCount(null, headersById), 0);
  assert.equal(listEntryCount({ list: { 999: 1 } }, headersById), 0);
  assert.equal(listEntryCount({ list: { 1: 2024, 2: 2025 } }, headersById), 2);
  assert.equal(
    listEntryCount({ list: { 1: { A: 1, B: 1 } }, genera: { Rosa: { C: 1, D: 1 } } }, headersById),
    4
  );
});

test('firebase.json has no wildcard rewrites so unknown /list/ URLs return 404', () => {
  const config = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const rewrites = config.hosting.rewrites || [];
  assert.equal(rewrites.length, 0);
});

test('shouldSaveScrollOnLeave saves mid-restore when user moved or target reached, preserves clamped target otherwise', () => {
  assert.equal(shouldSaveScrollOnLeave(false, { target: 1200, placedY: 0 }, 0), true);
  assert.equal(shouldSaveScrollOnLeave(true, { target: 0, placedY: 0 }, 450), true);
  assert.equal(shouldSaveScrollOnLeave(true, { target: 0, placedY: 0 }, 0), true);
  assert.equal(shouldSaveScrollOnLeave(true, { target: 1200, placedY: 1200 }, 1200), true);
  assert.equal(shouldSaveScrollOnLeave(true, { target: 1200, placedY: 500 }, 200), true);
  assert.equal(shouldSaveScrollOnLeave(true, { target: 1200, placedY: 500 }, 500), false);
  assert.equal(shouldSaveScrollOnLeave(true, { target: 1200, placedY: 0 }, 0), false);
});

test('trackFilterResult sends filter_result when only kind=conifer is set', async () => {
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origLocalStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: () => 'granted',
    setItem: () => {},
  };
  globalThis.document = {
    head: { appendChild: () => {} },
    createElement: () => ({}),
    cookie: '',
    title: '',
  };
  globalThis.window = {
    location: { hostname: 'localhost', origin: 'http://localhost', pathname: '/identify/' },
    dataLayer: [],
  };
  const { mods, close } = await loadModules(['/src/analytics.js']);
  try {
    const { allowAnalytics, trackFilterResult } = mods['/src/analytics.js'];
    allowAnalytics();
    globalThis.window.dataLayer.length = 0;

    trackFilterResult({ kind: '', color: '', habitat: '', petal: '', leaf: '', cone: '', region: '', count: 1400 });
    assert.equal(
      globalThis.window.dataLayer.filter((e) => e[0] === 'event' && e[1] === 'filter_result').length,
      0
    );

    trackFilterResult({ kind: 'conifer', color: '', habitat: '', petal: '', leaf: '', cone: '', region: '', count: 25 });
    const fired = globalThis.window.dataLayer.filter((e) => e[0] === 'event' && e[1] === 'filter_result');
    assert.equal(fired.length, 1);
    assert.equal(fired[0][2].kind, 'conifer');
    assert.equal(fired[0][2].count, 25);

    globalThis.window.dataLayer.length = 0;
    trackFilterResult({ kind: 'fern', color: '', habitat: '', petal: '', leaf: '', cone: '', frond: '1', sorus: '', region: '', count: 3 });
    const fernFired = globalThis.window.dataLayer.filter((e) => e[0] === 'event' && e[1] === 'filter_result');
    assert.equal(fernFired.length, 1);
    assert.equal(fernFired[0][2].kind, 'fern');
    assert.equal(fernFired[0][2].frond, '1');
    assert.equal(fernFired[0][2].count, 3);
    assert.equal(fernFired[0][2].sorus, undefined);
  } finally {
    await close();
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.localStorage = origLocalStorage;
  }
});

test('loadLanguageList rejects on fetch failure instead of treating it as a missing list', async () => {
  const origFetch = globalThis.fetch;
  const { mods, close } = await loadModules(['/src/api.js']);
  try {
    const { loadLanguageList } = mods['/src/api.js'];

    globalThis.fetch = async () => ({ ok: false, status: 503 });
    await assert.rejects(() => loadLanguageList('de', 'FailList'), /503/);

    globalThis.fetch = async () => {
      throw new TypeError('network down');
    };
    await assert.rejects(() => loadLanguageList('de', 'NetworkFail'), /network down/);

    globalThis.fetch = async () => ({ ok: true, json: async () => null });
    assert.equal(await loadLanguageList('de', 'MissingList'), null);

    const payload = { list: { 1: 2025 } };
    globalThis.fetch = async () => ({ ok: true, json: async () => payload });
    assert.deepEqual(await loadLanguageList('de', 'RealList'), payload);
  } finally {
    await close();
    globalThis.fetch = origFetch;
  }
});
