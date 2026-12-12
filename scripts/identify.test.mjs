import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attachFilters,
  optionCounts,
  parseSelection,
  plantMatches,
  selectionActive,
  selectionQuery,
} from '../src/identify.mjs';

const maple = {
  name: 'Acer campestre',
  filterColor: [5, 2],
  filterHabitat: [4, 7, 8],
  filterPetal: [2],
  filterDistribution: [11, 13],
};

const daisy = {
  name: 'Bellis perennis',
  filterColor: [1, 3],
  filterHabitat: [1, 8],
  filterPetal: [3],
  filterDistribution: [11],
};

const gardenOnly = {
  name: 'Cultivated example',
  filterColor: [4],
  filterPetal: [4],
  filterDistribution: [11],
};

const plants = [maple, daisy, gardenOnly];

test('a plant matches each of its colors, habitats, petals, and regions', () => {
  assert.equal(plantMatches(maple, parseSelection({ color: '2' })), true);
  assert.equal(plantMatches(maple, parseSelection({ color: '1' })), false);
  assert.equal(plantMatches(maple, parseSelection({ color: '5', habitat: '4', petal: '2', region: '11' })), true);
  assert.equal(plantMatches(maple, parseSelection({ color: '5', region: '20' })), false);
});

test('an empty habitat slot keeps a plant with no wild habitat', () => {
  assert.equal(plantMatches(gardenOnly, parseSelection({ color: '4' })), true);
  assert.equal(plantMatches(gardenOnly, parseSelection({ color: '4', habitat: '1' })), false);
});

test('unknown filter codes are ignored', () => {
  const selection = parseSelection({ color: '9', habitat: '2', petal: 'x', region: '11' });
  assert.deepEqual(selection, {
    kind: '',
    color: '',
    habitat: '',
    petal: '',
    region: '11',
    leaf: '',
    cone: '',
    frond: '',
    sorus: '',
  });
  assert.equal(selectionActive(selection), true);
  assert.equal(selectionActive(parseSelection({})), false);
});

test('the query round-trips only the chosen slots', () => {
  const selection = parseSelection({ color: '1', petal: '3' });
  const again = parseSelection(selectionQuery(selection));
  assert.deepEqual(again, {
    kind: '',
    color: '1',
    habitat: '',
    petal: '3',
    region: '',
    leaf: '',
    cone: '',
    frond: '',
    sorus: '',
  });
  assert.equal(selectionQuery(selection).has('kind'), false);
});

test('a conifer stays out of the flower key and in the conifer key', () => {
  const spruce = {
    name: 'Picea abies',
    filterHabitat: [4],
    filterDistribution: [11],
    filterLeaf: [2],
    filterCone: [1],
  };
  const withSpruce = [...plants, spruce];
  assert.equal(plantMatches(spruce, parseSelection({})), false);
  assert.equal(plantMatches(spruce, parseSelection({ kind: 'conifer' })), true);
  assert.equal(plantMatches(spruce, parseSelection({ kind: 'conifer', leaf: '2', cone: '1' })), true);
  assert.equal(plantMatches(spruce, parseSelection({ kind: 'conifer', leaf: '5' })), false);
  assert.equal(plantMatches(maple, parseSelection({ kind: 'conifer' })), false);
  assert.equal(optionCounts(withSpruce, parseSelection({}), 'color')['5'], 1);
  const conifers = parseSelection({ kind: 'conifer' });
  assert.equal(optionCounts(withSpruce, conifers, 'leaf')['2'], 1);
  assert.equal(optionCounts(withSpruce, conifers, 'leaf')['5'], 0);
  const query = selectionQuery(parseSelection({ kind: 'conifer', leaf: '2', habitat: '4' }));
  assert.equal(query.get('kind'), 'conifer');
  assert.equal(query.get('leaf'), '2');
  assert.equal(query.get('color'), null);
  assert.equal(query.get('petal'), null);
});

test('a fern stays out of the flower key and the conifer key', () => {
  const male = {
    name: 'Dryopteris filix-mas',
    filterHabitat: [4],
    filterDistribution: [11],
    filterFrond: [1],
    filterSorus: [1],
  };
  const withMale = [...plants, male];
  assert.equal(plantMatches(male, parseSelection({})), false);
  assert.equal(plantMatches(male, parseSelection({ kind: 'conifer' })), false);
  assert.equal(plantMatches(male, parseSelection({ kind: 'fern' })), true);
  assert.equal(plantMatches(male, parseSelection({ kind: 'fern', frond: '1', sorus: '1' })), true);
  assert.equal(plantMatches(male, parseSelection({ kind: 'fern', frond: '5' })), false);
  assert.equal(plantMatches(maple, parseSelection({ kind: 'fern' })), false);
  assert.equal(optionCounts(withMale, parseSelection({}), 'color')['5'], 1);
  const ferns = parseSelection({ kind: 'fern' });
  assert.equal(optionCounts(withMale, ferns, 'frond')['1'], 1);
  assert.equal(optionCounts(withMale, ferns, 'sorus')['1'], 1);
  assert.equal(optionCounts(withMale, ferns, 'frond')['5'], 0);
  const query = selectionQuery(parseSelection({ kind: 'fern', frond: '1', habitat: '4' }));
  assert.equal(query.get('kind'), 'fern');
  assert.equal(query.get('frond'), '1');
  assert.equal(query.get('color'), null);
  assert.equal(query.get('leaf'), null);
  const both = {
    name: 'Mixed codes',
    filterLeaf: [2],
    filterFrond: [1],
    filterColor: [5],
  };
  assert.equal(plantMatches(both, parseSelection({})), false);
  assert.equal(plantMatches(both, parseSelection({ kind: 'conifer' })), false);
  assert.equal(plantMatches(both, parseSelection({ kind: 'fern' })), true);
});

test('option counts follow the other selected slots', () => {
  const open = parseSelection({});
  assert.equal(optionCounts(plants, open, 'color')['2'], 1);
  assert.equal(optionCounts(plants, open, 'color')['1'], 1);
  assert.equal(optionCounts(plants, open, 'color')['5'], 1);
  const middleEurope = parseSelection({ region: '11' });
  assert.equal(optionCounts(plants, middleEurope, 'petal')['2'], 1);
  assert.equal(optionCounts(plants, middleEurope, 'petal')['3'], 1);
  assert.equal(optionCounts(plants, middleEurope, 'petal')['4'], 1);
  assert.equal(optionCounts(plants, parseSelection({ color: '1' }), 'habitat')['4'], 0);
  assert.equal(optionCounts(plants, parseSelection({ color: '1' }), 'habitat')['1'], 1);
});

test('filter rows join the catalog by id, then by name', () => {
  const headers = [
    { id: 0, name: 'Acer campestre', illustrationUrl: 'plate.webp' },
    { id: 9, name: 'Renamed in the book' },
  ];
  const raw = {
    0: { name: 'Acer campestre', filterColor: [5], filterPetal: [2] },
    4: { name: 'Renamed in the book', filterColor: [1], filterHabitat: [8] },
  };
  const joined = attachFilters(headers, raw);
  assert.equal(joined[0].illustrationUrl, 'plate.webp');
  assert.deepEqual(joined[0].filterColor, [5]);
  assert.deepEqual(joined[1].filterColor, [1]);
  assert.deepEqual(joined[1].filterHabitat, [8]);
});
