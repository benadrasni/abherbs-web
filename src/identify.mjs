/** Four-step flower key. Codes match the field-guide v3 filter. */

export const COLORS = [
  { id: '1', labelKey: 'color_white' },
  { id: '2', labelKey: 'color_yellow' },
  { id: '3', labelKey: 'color_red' },
  { id: '4', labelKey: 'color_blue' },
  { id: '5', labelKey: 'color_green' },
];

export const HABITATS = [
  { id: '4', labelKey: 'guide_habitat_forest', examplesKey: 'guide_habitat_forest_examples' },
  { id: '1', labelKey: 'guide_habitat_meadow', examplesKey: 'guide_habitat_meadow_examples' },
  { id: '7', labelKey: 'guide_habitat_dry', examplesKey: 'guide_habitat_dry_examples' },
  { id: '8', labelKey: 'guide_habitat_fields', examplesKey: 'guide_habitat_fields_examples' },
  { id: '3', labelKey: 'guide_habitat_water', examplesKey: 'guide_habitat_water_examples' },
  { id: '9', labelKey: 'guide_habitat_heath', examplesKey: 'guide_habitat_heath_examples' },
  { id: '5', labelKey: 'guide_habitat_rock', examplesKey: 'guide_habitat_rock_examples' },
  { id: '10', labelKey: 'guide_habitat_coast', examplesKey: 'guide_habitat_coast_examples' },
];

export const PETALS = [
  { id: '1', labelKey: 'petal_4' },
  { id: '2', labelKey: 'petal_5' },
  { id: '3', labelKey: 'petal_many' },
  { id: '4', labelKey: 'petal_zygomorphic' },
];

export const LEAVES = [
  { id: '1', labelKey: 'guide_leaf_bundle', examplesKey: 'guide_leaf_bundle_ex' },
  { id: '2', labelKey: 'guide_leaf_single', examplesKey: 'guide_leaf_single_ex' },
  { id: '3', labelKey: 'guide_leaf_tuft', examplesKey: 'guide_leaf_tuft_ex' },
  { id: '4', labelKey: 'guide_leaf_scale', examplesKey: 'guide_leaf_scale_ex' },
  { id: '5', labelKey: 'guide_leaf_fan', examplesKey: 'guide_leaf_fan_ex' },
];

export const CONES = [
  { id: '1', labelKey: 'guide_cone_long', examplesKey: 'guide_cone_long_ex' },
  { id: '2', labelKey: 'guide_cone_round', examplesKey: 'guide_cone_round_ex' },
  { id: '3', labelKey: 'guide_cone_berry', examplesKey: 'guide_cone_berry_ex' },
];

export const FRONDS = [
  { id: '1', labelKey: 'guide_frond_divided', examplesKey: 'guide_frond_divided_ex' },
  { id: '2', labelKey: 'guide_frond_simple', examplesKey: 'guide_frond_simple_ex' },
  { id: '3', labelKey: 'guide_frond_jointed', examplesKey: 'guide_frond_jointed_ex' },
  { id: '4', labelKey: 'guide_frond_scale', examplesKey: 'guide_frond_scale_ex' },
  { id: '5', labelKey: 'guide_frond_quill', examplesKey: 'guide_frond_quill_ex' },
];

export const SORI = [
  { id: '1', labelKey: 'guide_sorus_dots', examplesKey: 'guide_sorus_dots_ex' },
  { id: '2', labelKey: 'guide_sorus_edge', examplesKey: 'guide_sorus_edge_ex' },
  { id: '3', labelKey: 'guide_sorus_separate', examplesKey: 'guide_sorus_separate_ex' },
  { id: '4', labelKey: 'guide_sorus_cone', examplesKey: 'guide_sorus_cone_ex' },
];

export const REGION_GROUPS = [
  {
    labelKey: 'europe',
    regions: [
      ['10', 'northern_europe'],
      ['11', 'middle_europe'],
      ['12', 'southwestern_europe'],
      ['13', 'southeastern_europe'],
      ['14', 'eastern_europe'],
    ],
  },
  {
    labelKey: 'africa',
    regions: [
      ['20', 'northern_africa'],
      ['21', 'macaronesia'],
      ['22', 'west_tropical_africa'],
      ['23', 'west_central_tropical_africa'],
      ['24', 'northeast_tropical_africa'],
      ['25', 'east_tropical_africa'],
      ['26', 'south_tropical_africa'],
      ['27', 'southern_africa'],
      ['28', 'middle_atlantic_ocean'],
      ['29', 'western_indian_ocean'],
    ],
  },
  {
    labelKey: 'asia_temperate',
    regions: [
      ['30', 'siberia'],
      ['31', 'russian_far_east'],
      ['32', 'middle_asia'],
      ['33', 'caucasus'],
      ['34', 'western_asia'],
      ['35', 'arabian_peninsula'],
      ['36', 'china'],
      ['37', 'mongolia'],
      ['38', 'eastern_asia'],
    ],
  },
  {
    labelKey: 'asia_tropical',
    regions: [
      ['40', 'indian_subcontinent'],
      ['41', 'indochina'],
      ['42', 'malesia'],
      ['43', 'papuasia'],
    ],
  },
  {
    labelKey: 'australasia',
    regions: [
      ['50', 'australia'],
      ['51', 'new_zealand'],
    ],
  },
  {
    labelKey: 'pacific',
    regions: [
      ['60', 'southwestern_pacific'],
      ['61', 'south_central_pacific'],
      ['62', 'northwestern_pacific'],
      ['63', 'north_central_pacific'],
    ],
  },
  {
    labelKey: 'northern_america',
    regions: [
      ['70', 'subarctic_america'],
      ['71', 'western_canada'],
      ['72', 'eastern_canada'],
      ['73', 'northwestern_usa'],
      ['74', 'north_central_usa'],
      ['75', 'northeastern_usa'],
      ['76', 'southwestern_usa'],
      ['77', 'south_central_usa'],
      ['78', 'southeastern_usa'],
      ['79', 'mexico'],
    ],
  },
  {
    labelKey: 'southern_america',
    regions: [
      ['80', 'central_america'],
      ['81', 'caribbean'],
      ['82', 'northern_south_america'],
      ['83', 'western_south_america'],
      ['84', 'brazil'],
      ['85', 'southern_south_america'],
    ],
  },
  {
    labelKey: 'guide_region_antarctic',
    regions: [
      ['90', 'subantarctic_islands'],
      ['91', 'antarctic_continent'],
    ],
  },
];

/** Same short list the field guide shows before “All regions”. */
export const FEATURED_REGIONS = ['10', '11', '12', '13', '14', '75', '77', '78'];

const FLOWER_AXES = ['color', 'habitat', 'petal', 'region'];
const CONIFER_AXES = ['leaf', 'habitat', 'cone', 'region'];
const FERN_AXES = ['frond', 'habitat', 'sorus', 'region'];

const FIELDS = {
  color: 'filterColor',
  habitat: 'filterHabitat',
  petal: 'filterPetal',
  region: 'filterDistribution',
  leaf: 'filterLeaf',
  cone: 'filterCone',
  frond: 'filterFrond',
  sorus: 'filterSorus',
};

function axesFor(selection) {
  if (selection && selection.kind === 'fern') return FERN_AXES;
  if (selection && selection.kind === 'conifer') return CONIFER_AXES;
  return FLOWER_AXES;
}

function allowedSet(rows, idOf) {
  return new Set(rows.map(idOf));
}

const ALLOWED = {
  color: allowedSet(COLORS, (row) => row.id),
  habitat: allowedSet(HABITATS, (row) => row.id),
  petal: allowedSet(PETALS, (row) => row.id),
  leaf: allowedSet(LEAVES, (row) => row.id),
  cone: allowedSet(CONES, (row) => row.id),
  frond: allowedSet(FRONDS, (row) => row.id),
  sorus: allowedSet(SORI, (row) => row.id),
  region: allowedSet(
    REGION_GROUPS.flatMap((group) => group.regions),
    (row) => row[0]
  ),
};

const LABEL_KEYS = {};
COLORS.forEach((row) => {
  LABEL_KEYS['color:' + row.id] = row.labelKey;
});
HABITATS.forEach((row) => {
  LABEL_KEYS['habitat:' + row.id] = row.labelKey;
});
PETALS.forEach((row) => {
  LABEL_KEYS['petal:' + row.id] = row.labelKey;
});
LEAVES.forEach((row) => {
  LABEL_KEYS['leaf:' + row.id] = row.labelKey;
});
CONES.forEach((row) => {
  LABEL_KEYS['cone:' + row.id] = row.labelKey;
});
FRONDS.forEach((row) => {
  LABEL_KEYS['frond:' + row.id] = row.labelKey;
});
SORI.forEach((row) => {
  LABEL_KEYS['sorus:' + row.id] = row.labelKey;
});
REGION_GROUPS.forEach((group) => {
  group.regions.forEach(([id, labelKey]) => {
    LABEL_KEYS['region:' + id] = labelKey;
  });
});

export function filterCodes(value) {
  if (value == null || value === '') return [];
  if (Array.isArray(value)) {
    return value.map((code) => String(code)).filter((code) => code !== '');
  }
  if (typeof value === 'object') {
    return Object.keys(value).filter((key) => value[key]);
  }
  return [String(value)];
}

export function labelKeyFor(axis, id) {
  return LABEL_KEYS[axis + ':' + id] || '';
}

function readParam(params, key) {
  if (!params) return '';
  if (typeof params.get === 'function') return params.get(key) || '';
  const value = params[key];
  return value == null ? '' : String(value);
}

function emptySelection(kind) {
  const named = kind === 'conifer' || kind === 'fern' ? kind : '';
  return {
    kind: named,
    color: '',
    habitat: '',
    petal: '',
    region: '',
    leaf: '',
    cone: '',
    frond: '',
    sorus: '',
  };
}

export function isFernPlant(plant) {
  return filterCodes(plant && plant.filterFrond).length > 0;
}

export function isConiferPlant(plant) {
  return filterCodes(plant && plant.filterLeaf).length > 0 && !isFernPlant(plant);
}

function readKind(params) {
  const kind = readParam(params, 'kind');
  return kind === 'conifer' || kind === 'fern' ? kind : '';
}

export function parseSelection(params) {
  const kind = readKind(params);
  const selection = emptySelection(kind);
  axesFor(selection).forEach((axis) => {
    const value = readParam(params, axis);
    selection[axis] = ALLOWED[axis].has(value) ? value : '';
  });
  return selection;
}

export function selectionQuery(selection) {
  const params = new URLSearchParams();
  if (selection && (selection.kind === 'conifer' || selection.kind === 'fern')) {
    params.set('kind', selection.kind);
  }
  axesFor(selection).forEach((axis) => {
    if (selection && selection[axis]) params.set(axis, selection[axis]);
  });
  return params;
}

export function selectionActive(selection) {
  return axesFor(selection).some((axis) => selection && selection[axis]);
}

function kindOf(plant) {
  if (isFernPlant(plant)) return 'fern';
  if (isConiferPlant(plant)) return 'conifer';
  return '';
}

export function plantMatches(plant, selection) {
  if (!plant) return false;
  const want = selection && (selection.kind === 'fern' || selection.kind === 'conifer') ? selection.kind : '';
  if (kindOf(plant) !== want) return false;
  return axesFor(selection).every((axis) => {
    const chosen = selection && selection[axis];
    if (!chosen) return true;
    return filterCodes(plant[FIELDS[axis]]).includes(chosen);
  });
}

function matchesOtherAxes(plant, selection, axis) {
  const want = selection && (selection.kind === 'fern' || selection.kind === 'conifer') ? selection.kind : '';
  if (kindOf(plant) !== want) return false;
  return axesFor(selection).every((other) => {
    if (other === axis) return true;
    const chosen = selection && selection[other];
    if (!chosen) return true;
    return filterCodes(plant[FIELDS[other]]).includes(chosen);
  });
}

export function optionCounts(plants, selection, axis) {
  const ids = ALLOWED[axis];
  const counts = {};
  ids.forEach((id) => {
    counts[id] = 0;
  });
  (plants || []).forEach((plant) => {
    if (!matchesOtherAxes(plant, selection, axis)) return;
    filterCodes(plant[FIELDS[axis]]).forEach((code) => {
      if (ids.has(code)) counts[code] += 1;
    });
  });
  return counts;
}

export function attachFilters(headers, raw) {
  const byId = new Map();
  const byName = new Map();
  const rows = [];
  if (Array.isArray(raw)) {
    raw.forEach((row, index) => {
      if (!row || !row.name) return;
      const id = row.id != null ? Number(row.id) : index;
      rows.push({ ...row, id: Number.isNaN(id) ? index : id });
    });
  } else if (raw && typeof raw === 'object') {
    Object.keys(raw).forEach((key) => {
      const row = raw[key];
      if (!row || !row.name) return;
      const fromRow = row.id != null ? Number(row.id) : Number(key);
      rows.push({ ...row, id: Number.isNaN(fromRow) ? key : fromRow });
    });
  }
  rows.forEach((row) => {
    byId.set(String(row.id), row);
    if (!byName.has(row.name)) byName.set(row.name, row);
  });
  return (headers || []).map((header) => {
    const row =
      (header && header.id != null && byId.get(String(header.id))) ||
      (header && byName.get(header.name));
    if (!row) return header;
    return {
      ...header,
      filterColor: row.filterColor,
      filterHabitat: row.filterHabitat,
      filterPetal: row.filterPetal,
      filterDistribution: row.filterDistribution,
      filterLeaf: row.filterLeaf,
      filterCone: row.filterCone,
      filterFrond: row.filterFrond,
      filterSorus: row.filterSorus,
    };
  });
}
