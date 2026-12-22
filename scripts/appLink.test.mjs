import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { appleSmartBanner } from '../src/appLink.mjs';

const require = createRequire(import.meta.url);
const { inject } = require('./generate_seo.js');

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the Smart App Banner names a species, genus, or family and nothing else', () => {
  assert.equal(appleSmartBanner('https://whatsthatflower.com/'), 'app-id=1449982118');
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/families/'),
    'app-id=1449982118',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/family/'),
    'app-id=1449982118',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/genera/'),
    'app-id=1449982118',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/genus/'),
    'app-id=1449982118',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/plant/Bellis%20perennis/'),
    'app-id=1449982118, app-argument=https://whatsthatflower.com/plant/Bellis%20perennis/',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/de/plant/Bellis%20perennis/'),
    'app-id=1449982118, app-argument=https://whatsthatflower.com/de/plant/Bellis%20perennis/',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/genus/Bellis/'),
    'app-id=1449982118, app-argument=https://whatsthatflower.com/genus/Bellis/',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/de/genus/Bellis/'),
    'app-id=1449982118, app-argument=https://whatsthatflower.com/de/genus/Bellis/',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/family/Rosaceae/'),
    'app-id=1449982118, app-argument=https://whatsthatflower.com/family/Rosaceae/',
  );
  assert.equal(
    appleSmartBanner('https://whatsthatflower.com/de/family/Rosaceae/'),
    'app-id=1449982118, app-argument=https://whatsthatflower.com/de/family/Rosaceae/',
  );
});

test('association files claim only this app and species, genus, and family pages', () => {
  const assetlinks = JSON.parse(
    fs.readFileSync(path.join(root, 'public/.well-known/assetlinks.json'), 'utf8'),
  );
  assert.equal(assetlinks.length, 1);
  assert.equal(assetlinks[0].target.package_name, 'sk.ab.herbs');
  assert.deepEqual(assetlinks[0].target.sha256_cert_fingerprints, [
    '05:1A:0F:08:AD:5C:7B:39:DD:B4:10:21:E4:34:1B:DE:1C:BE:EF:12:D4:19:0F:1B:D1:53:4F:5B:6F:12:04:BA',
  ]);

  const aasa = JSON.parse(
    fs.readFileSync(path.join(root, 'public/.well-known/apple-app-site-association'), 'utf8'),
  );
  const detail = aasa.applinks.details[0];
  assert.equal(detail.appID, '7UC4T3C62B.sk.ab.herbs');
  assert.ok(detail.paths.includes('/plant/*'));
  assert.ok(detail.paths.includes('/*/plant/*'));
  assert.ok(detail.paths.includes('NOT /genus/'));
  assert.ok(detail.paths.includes('NOT /*/genus/'));
  assert.ok(detail.paths.includes('/genus/*'));
  assert.ok(detail.paths.includes('/*/genus/*'));
  assert.ok(detail.paths.includes('NOT /family/'));
  assert.ok(detail.paths.includes('NOT /*/family/'));
  assert.ok(detail.paths.includes('/family/*'));
  assert.ok(detail.paths.includes('/*/family/*'));
  assert.equal(detail.paths.includes('/*'), false);
  const open = detail.components.filter((item) => !item.exclude).map((item) => item['/']);
  assert.deepEqual(open, [
    '/plant/*',
    '/*/plant/*',
    '/genus/*',
    '/*/genus/*',
    '/family/*',
    '/*/family/*',
  ]);
});

test('inject() writes Smart App Banner app-argument into first-load HTML for plant, genus, and family shells only', () => {
  const template = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const withArg = [
    {
      lang: 'en',
      parts: ['plant', 'Bellis perennis'],
      url: 'https://whatsthatflower.com/plant/Bellis%20perennis/',
    },
    {
      lang: 'de',
      parts: ['plant', 'Bellis perennis'],
      url: 'https://whatsthatflower.com/de/plant/Bellis%20perennis/',
    },
    {
      lang: 'en',
      parts: ['genus', 'Bellis'],
      url: 'https://whatsthatflower.com/genus/Bellis/',
    },
    {
      lang: 'de',
      parts: ['genus', 'Bellis'],
      url: 'https://whatsthatflower.com/de/genus/Bellis/',
    },
    {
      lang: 'en',
      parts: ['family', 'Rosaceae'],
      url: 'https://whatsthatflower.com/family/Rosaceae/',
    },
    {
      lang: 'de',
      parts: ['family', 'Rosaceae'],
      url: 'https://whatsthatflower.com/de/family/Rosaceae/',
    },
  ];
  for (const page of withArg) {
    const html = inject(template, { ...page, title: 'Title', description: 'Desc' });
    assert.ok(
      html.includes(`<meta name="apple-itunes-app" content="app-id=1449982118, app-argument=${page.url}">`),
      `expected app-argument in ${page.url}`,
    );
  }

  const withoutArg = [
    { lang: 'en', parts: [], url: 'https://whatsthatflower.com/' },
    { lang: 'en', parts: ['families'], url: 'https://whatsthatflower.com/families/' },
    { lang: 'en', parts: ['genera'], url: 'https://whatsthatflower.com/genera/' },
    {
      lang: 'cs',
      parts: ['list', 'Rostlina roku'],
      url: 'https://whatsthatflower.com/cs/list/Rostlina%20roku/',
      hreflang: false,
    },
  ];
  for (const page of withoutArg) {
    const html = inject(template, { ...page, title: 'Title', description: 'Desc' });
    assert.ok(
      html.includes('<meta name="apple-itunes-app" content="app-id=1449982118">'),
      `expected bare app-id in ${page.url}`,
    );
    assert.equal(html.includes('app-argument='), false, `unexpected app-argument in ${page.url}`);
  }
});
