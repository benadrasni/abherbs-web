import { ORDER_ANCESTORS, ORDER_INDEX } from './apgOrder.mjs';

const KNOWN_ORDERS = new Set(Object.keys(ORDER_ANCESTORS));

export function genusOfName(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts[0] === '×' || parts[0] === 'x') parts.shift();
  return parts[0] || '';
}

export function orderOfHeader(header) {
  const path = (header && (header.url || header.illustrationUrl)) || '';
  const first = String(path).split('/')[0];
  return KNOWN_ORDERS.has(first) ? first : '';
}

function ensureChild(parent, rank, name) {
  const id = rank + ':' + name;
  let child = parent._byId && parent._byId[id];
  if (!child) {
    child = { id, rank, name, count: 0, children: [], parent };
    parent.children.push(child);
    if (!parent._byId) parent._byId = {};
    parent._byId[id] = child;
  }
  return child;
}

function cladeOrder(node) {
  if (node.rank === 'order') return ORDER_INDEX.has(node.name) ? ORDER_INDEX.get(node.name) : 9999;
  if (!node.children.length) return 9999;
  let best = 9999;
  node.children.forEach((child) => {
    const value = cladeOrder(child);
    if (value < best) best = value;
  });
  return best;
}

function sortTree(node) {
  node.children.forEach(sortTree);
  if (node.rank === 'order' || node.rank === 'family' || node.rank === 'genus') {
    node.children.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return;
  }
  node.children.sort((a, b) => cladeOrder(a) - cladeOrder(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/**
 * Book-only tree. Root is Plantae. Clades and the order come from the
 * photo folder, which is the APG order, plus the spine in apgOrder.
 * Family, genus, and species hang beneath each order.
 */
export function buildTaxonomyTree(headers) {
  const root = {
    id: 'kingdom:Plantae',
    rank: 'kingdom',
    name: 'Plantae',
    count: 0,
    children: [],
    parent: null,
  };
  (headers || []).forEach((header) => {
    const order = orderOfHeader(header);
    const family = String((header && header.family) || '').trim();
    const genus = genusOfName(header && header.name);
    const species = String((header && header.name) || '').trim();
    if (!order || !family || !genus || !species) return;
    let node = root;
    node.count += 1;
    ORDER_ANCESTORS[order].forEach((name) => {
      node = ensureChild(node, 'clade', name);
      node.count += 1;
    });
    node = ensureChild(node, 'order', order);
    node.count += 1;
    node = ensureChild(node, 'family', family);
    node.count += 1;
    node = ensureChild(node, 'genus', genus);
    node.count += 1;
    node = ensureChild(node, 'species', species);
    node.count += 1;
    node.header = header;
  });
  sortTree(root);
  return root;
}

export function flattenTree(root) {
  const out = [];
  function walk(node) {
    if (!node) return;
    out.push(node);
    node.children.forEach(walk);
  }
  walk(root);
  return out;
}

export function treeCounts(root) {
  let families = 0;
  let genera = 0;
  flattenTree(root).forEach((node) => {
    if (node.rank === 'family') families += 1;
    else if (node.rank === 'genus') genera += 1;
  });
  return { species: root ? root.count : 0, families, genera };
}

const FIND_RANK = ['family', 'genus', 'species', 'order', 'clade', 'kingdom'];

export function findTreeNode(root, name) {
  const want = String(name || '').trim();
  if (!root || !want) return null;
  const found = {};
  function walk(node) {
    if (node.name === want && !found[node.rank]) found[node.rank] = node;
    node.children.forEach(walk);
  }
  walk(root);
  for (let i = 0; i < FIND_RANK.length; i++) {
    if (found[FIND_RANK[i]]) return found[FIND_RANK[i]];
  }
  return null;
}

export function ancestorChain(node) {
  const list = [];
  let current = node;
  while (current) {
    list.push(current);
    current = current.parent;
  }
  list.reverse();
  return list;
}

function foldSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function scoreName(folded, needle) {
  if (!folded || !needle) return 99;
  if (folded === needle) return 0;
  if (folded.startsWith(needle)) return 1;
  if (folded.includes(needle)) return 2;
  return 99;
}

/** Families, genera, species, orders, and clades. `namesOf` returns vernaculars. */
export function matchTreeNodes(nodes, query, namesOf) {
  const needle = foldSearch(query).trim();
  if (!needle) return [];
  const hits = [];
  (nodes || []).forEach((node) => {
    if (!node || node.rank === 'kingdom') return;
    let score = scoreName(foldSearch(node.name), needle);
    const vernaculars = namesOf ? namesOf(node.name, node) : [];
    (vernaculars || []).forEach((name) => {
      score = Math.min(score, scoreName(foldSearch(name), needle));
    });
    if (score < 99) hits.push({ node, score });
  });
  hits.sort((a, b) => a.score - b.score || (a.node.name < b.node.name ? -1 : 1));
  return hits.slice(0, 8);
}

export function renderTreeOutline(root, hrefOf, escapeHtml) {
  const esc = escapeHtml || ((value) => String(value || ''));
  function item(node) {
    const href = hrefOf ? hrefOf(node) : '';
    const name = esc(node.name);
    const label = href ? '<a href="' + esc(href) + '">' + name + '</a>' : name;
    const kids = node.children.map(item).join('');
    return '<li>' + label + (kids ? '<ul>' + kids + '</ul>' : '') + '</li>';
  }
  if (!root) return '';
  return '<nav><ul>' + item(root) + '</ul></nav>';
}
