import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ancestorChain,
  buildTaxonomyTree,
  findTreeNode,
  flattenTree,
  matchTreeNodes,
  renderTreeOutline,
} from '../src/taxonomyTree.mjs';
import { fitCamera, frameCamera, labelShown, layoutTree, visibleLabels, zoomCamera } from '../src/treeLayout.mjs';

function plant(name, family, order) {
  return { name, family, url: `${order}/photo` };
}

function named(root, name, rank) {
  let found = null;
  function walk(node) {
    if (node.name === name && (!rank || node.rank === rank)) found = node;
    node.children.forEach(walk);
  }
  walk(root);
  return found;
}

test('Bellis hangs from Asteraceae, Asterales, Campanulids, and Asterids', () => {
  const root = buildTaxonomyTree([plant('Bellis perennis', 'Asteraceae', 'Asterales')]);
  const bellis = named(root, 'Bellis', 'genus');
  assert.deepEqual(
    ancestorChain(bellis).map((node) => node.name),
    [
      'Plantae',
      'Tracheophyta',
      'Spermatophyta',
      'Angiosperms',
      'Mesangiosperms',
      'Eudicots',
      'Superasterids',
      'Asterids',
      'Campanulids',
      'Asterales',
      'Asteraceae',
      'Bellis',
    ]
  );
});

test('an unknown order is skipped and a leading hybrid mark is not a genus', () => {
  const root = buildTaxonomyTree([
    plant('Bellis annua', 'Asteraceae', 'Asterales'),
    plant('× Bellis perennis', 'Asteraceae', 'Asterales'),
    plant('Nope spec', 'Nopeaceae', 'NotAnOrder'),
    { name: 'Orphan spec', family: '', url: 'Asterales/photo' },
  ]);
  assert.equal(root.count, 2);
  assert.equal(named(root, 'Nopeaceae'), null);
  assert.equal(named(root, '×'), null);
  assert.equal(named(root, 'Bellis', 'genus').count, 2);
});

test('families and genera sort by Latin code point', () => {
  const root = buildTaxonomyTree([
    plant('Campanula rotundifolia', 'Campanulaceae', 'Asterales'),
    plant('Bellis perennis', 'Asteraceae', 'Asterales'),
    plant('Achillea millefolium', 'Asteraceae', 'Asterales'),
  ]);
  const order = named(root, 'Asterales', 'order');
  assert.deepEqual(
    order.children.map((node) => node.name),
    ['Asteraceae', 'Campanulaceae']
  );
  assert.deepEqual(
    named(root, 'Asteraceae', 'family').children.map((node) => node.name),
    ['Achillea', 'Bellis']
  );
});

test('Asterids children follow APG order, with campanulids before lamiids', () => {
  const root = buildTaxonomyTree([
    plant('Lamium album', 'Lamiaceae', 'Lamiales'),
    plant('Bellis perennis', 'Asteraceae', 'Asterales'),
    plant('Erica carnea', 'Ericaceae', 'Ericales'),
  ]);
  assert.deepEqual(
    named(root, 'Asterids', 'clade').children.map((node) => node.name),
    ['Ericales', 'Campanulids', 'Lamiids']
  );
});

test('flowering plants, conifers, and ferns group under Tracheophyta, Spermatophyta, Gymnosperms, and Pteridophyta', () => {
  const root = buildTaxonomyTree([
    plant('Lycopodium clavatum', 'Lycopodiaceae', 'Lycopodiales'),
    plant('Polypodium vulgare', 'Polypodiaceae', 'Polypodiales'),
    plant('Pinus sylvestris', 'Pinaceae', 'Pinales'),
    plant('Lamium album', 'Lamiaceae', 'Lamiales'),
    plant('Bellis perennis', 'Asteraceae', 'Asterales'),
  ]);
  assert.deepEqual(
    root.children.map((node) => node.name),
    ['Tracheophyta']
  );
  assert.deepEqual(
    named(root, 'Tracheophyta', 'clade').children.map((node) => node.name),
    ['Spermatophyta', 'Pteridophyta']
  );
  assert.deepEqual(
    named(root, 'Spermatophyta', 'clade').children.map((node) => node.name),
    ['Angiosperms', 'Gymnosperms']
  );
  assert.deepEqual(
    named(root, 'Gymnosperms', 'clade').children.map((node) => node.name),
    ['Pinophyta']
  );
  assert.deepEqual(
    named(root, 'Pteridophyta', 'clade').children.map((node) => node.name),
    ['Polypodiophyta', 'Lycopodiophyta']
  );
});

test('a same name prefers the family over the genus', () => {
  const root = buildTaxonomyTree([plant('Bellis perennis', 'Bellis', 'Asterales')]);
  assert.equal(findTreeNode(root, 'Bellis').rank, 'family');
});

test('a parent sits on the midpoint of its children', () => {
  const layout = layoutTree(
    buildTaxonomyTree([
      plant('Achillea millefolium', 'Asteraceae', 'Asterales'),
      plant('Bellis perennis', 'Asteraceae', 'Asterales'),
    ])
  );
  const family = named(layout.root, 'Asteraceae', 'family');
  const [first, last] = [family.children[0], family.children[family.children.length - 1]];
  assert.equal(family.y, (first.y + last.y) / 2);
});

test('zoom keeps the world point under the cursor', () => {
  const cam = { x: 10, y: 20, k: 1 };
  const next = zoomCamera(cam, 110, 70, 2);
  assert.equal((110 - next.x) / next.k, (110 - cam.x) / cam.k);
  assert.equal((70 - next.y) / next.k, (70 - cam.y) / cam.k);
});

test('fitCamera spreads columns horizontally across the viewport', () => {
  const layout = { width: 2140, height: 22506 };
  const cam = fitCamera(layout, 1280, 700);
  assert.ok(cam.k < 0.05);
  assert.ok(cam.kx > 0.5 && cam.kx <= 1);
  assert.ok(cam.x + layout.width * cam.kx <= 1280);
});

test('Bellis perennis hangs beneath Bellis with its catalog header', () => {
  const header = plant('Bellis perennis', 'Asteraceae', 'Asterales');
  const root = buildTaxonomyTree([header]);
  const bellis = named(root, 'Bellis', 'genus');
  const species = named(root, 'Bellis perennis', 'species');
  assert.ok(species);
  assert.equal(species.parent, bellis);
  assert.equal(species.header, header);
  assert.equal(species.count, 1);
});

test('frameCamera keeps parent context visible for species and genus', () => {
  const layout = { width: 2770, height: 43164 };
  const species = { rank: 'species', x: 2520, y: 12000, span: 22 };
  const desktopSpecies = frameCamera(species, 1280, 700, layout);
  assert.ok((species.x - 210) * desktopSpecies.kx + desktopSpecies.x > 300);
  const mobileSpecies = frameCamera(species, 390, 600, layout);
  assert.ok((species.x - 210) * mobileSpecies.kx + mobileSpecies.x > 10);

  const genus = { rank: 'genus', x: 2310, y: 12000, span: 220 };
  const desktopGenus = frameCamera(genus, 1280, 700, layout);
  assert.ok((genus.x - 210) * desktopGenus.kx + desktopGenus.x > 100);
});

test('zoomCamera preserves minKx when zooming vertically below the horizontal fit scale', () => {
  const cam = { x: 28, y: 24, k: 0.03, kx: 0.57 };
  const next = zoomCamera(cam, 640, 350, 0.06, 0.57);
  assert.equal(next.k, 0.06);
  assert.equal(next.kx, 0.57);
  assert.equal(next.x, cam.x);
});

test('adjacent genera hide until the on-screen gap is readable', () => {
  assert.equal(labelShown({ gap: 22 }, 0.5), false);
  assert.equal(labelShown({ gap: 22 }, 1), true);
});

test('a far zoom drops a child that would cover its parent', () => {
  const cam = { x: 28, y: 28, k: 0.03 };
  const nodes = [
    { name: 'Plantae', rank: 'kingdom', depth: 0, x: 0, y: 10000, gap: Infinity },
    { name: 'Angiosperms', rank: 'clade', depth: 1, x: 210, y: 10000, gap: 8000 },
    { name: 'Mesangiosperms', rank: 'clade', depth: 2, x: 420, y: 10040, gap: 4000 },
    { name: 'Pinophyta', rank: 'clade', depth: 1, x: 210, y: 2000, gap: 5000 },
  ];
  const shown = visibleLabels(nodes, cam, 1200, 800).map((node) => node.name);
  assert.deepEqual(shown.filter((name) => name === 'Plantae' || name === 'Pinophyta').sort(), ['Pinophyta', 'Plantae']);
  assert.equal(shown.includes('Angiosperms'), false);
  assert.equal(shown.includes('Mesangiosperms'), false);
});

test('genera a row apart both stay once the columns have room', () => {
  const cam = { x: 40, y: 40, k: 1 };
  const nodes = [
    { name: 'Achillea', rank: 'genus', depth: 8, x: 400, y: 100, gap: 22 },
    { name: 'Bellis', rank: 'genus', depth: 8, x: 400, y: 122, gap: 22 },
  ];
  const shown = visibleLabels(nodes, cam, 1400, 800).map((node) => node.name);
  assert.deepEqual(shown, ['Achillea', 'Bellis']);
});

test('a Latin prefix ranks above a vernacular substring', () => {
  const root = buildTaxonomyTree([
    plant('Bellis perennis', 'Asteraceae', 'Asterales'),
    plant('Campanula rotundifolia', 'Campanulaceae', 'Asterales'),
  ]);
  const hits = matchTreeNodes(flattenTree(root), 'bel', (name) =>
    name === 'Campanulaceae' ? ['bluebells'] : []
  );
  const bellis = hits.findIndex((hit) => hit.node.name === 'Bellis');
  const bells = hits.findIndex((hit) => hit.node.name === 'Campanulaceae');
  assert.ok(bellis >= 0 && bells > bellis);
});

test('the noscript outline links a family', () => {
  const root = buildTaxonomyTree([plant('Bellis perennis', 'Asteraceae', 'Asterales')]);
  const html = renderTreeOutline(
    root,
    (node) => (node.rank === 'family' ? `/family/${node.name}/` : ''),
    (value) => String(value)
  );
  assert.match(html, /<a href="\/family\/Asteraceae\/">Asteraceae<\/a>/);
  assert.match(html, /Bellis/);
});
