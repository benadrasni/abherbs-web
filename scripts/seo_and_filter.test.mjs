import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { notFoundHtml } = require('./generate_seo.js');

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
    const { isKnownRoute } = mods['/src/lib.js'];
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

test('404.html shell has noindex and no canonical or hreflang', () => {
  const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const html = notFoundHtml(template);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(html, /rel="canonical"/);
  assert.doesNotMatch(html, /hreflang=/);
  assert.doesNotMatch(html, /property="og:url"/);
  assert.match(html, /<title>Page not found\. — What's that flower\?<\/title>/);
});

test('firebase.json does not catch-all rewrite unknown URLs and rewrites list routes', () => {
  const config = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const rewrites = config.hosting.rewrites || [];
  assert.equal(rewrites.some((r) => r.source === '**'), false);
  assert.equal(rewrites.length, 1);
  const re = new RegExp(rewrites[0].regex);
  assert.equal(re.test('/list/Rostlina%20roku/'), true);
  assert.equal(re.test('/de/list/Blume%20des%20Jahres/'), true);
  assert.equal(re.test('/zh-hans/list/Example/'), true);
  assert.equal(re.test('/bogus/'), false);
  assert.equal(re.test('/de/bogus/'), false);
  assert.equal(re.test('/list/'), false);
  assert.equal(re.test('/list/a/b/'), false);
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
  } finally {
    await close();
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.localStorage = origLocalStorage;
  }
});
