import { illustrationFromHeaderUrl } from './api';

export {
  MUSHROOM_APP_STORE_URL,
  MUSHROOM_PLAY_URL,
  mushroomIdentifyUrl,
  mushroomUrl,
} from './mushroomLink.mjs';

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=sk.ab.herbs';
export const APP_STORE_URL = 'https://apps.apple.com/us/app/whats-that-flower/id1449982118';
const POWO_TAXON = 'https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:';
const GBIF_TAXON = 'https://www.gbif.org/species/';
const USDA_PLANTS = 'https://plants.usda.gov/home/plantProfile?symbol=';

export const RTL = new Set(['ar', 'fa', 'he']);

const COUNTRIES = {
  at: 'Austria',
  bg: 'Bulgaria',
  ch: 'Switzerland',
  cz: 'Czechia',
  de: 'Germany',
  dk: 'Denmark',
  ee: 'Estonia',
  es: 'Spain',
  fr: 'France',
  gb: 'United Kingdom',
  gr: 'Greece',
  hr: 'Croatia',
  hu: 'Hungary',
  it: 'Italy',
  jm: 'Jamaica',
  ky: 'Cayman Islands',
  mv: 'Maldives',
  mx: 'Mexico',
  no: 'Norway',
  pl: 'Poland',
  se: 'Sweden',
  si: 'Slovenia',
  sk: 'Slovakia',
  tr: 'Turkey',
  us: 'United States',
};

const regionNames = {};

export function countryName(code, lang) {
  if (!code) return '';
  const cc = String(code).toLowerCase();
  const locale = lang || 'en';
  try {
    if (!regionNames[locale] && typeof Intl !== 'undefined' && Intl.DisplayNames) {
      regionNames[locale] = new Intl.DisplayNames([locale], { type: 'region' });
    }
    const name = regionNames[locale] && regionNames[locale].of(cc.toUpperCase());
    if (name) return name;
  } catch (err) {
    // fall through to the English map
  }
  return COUNTRIES[cc] || cc.toUpperCase();
}

const SITE_ORIGIN = 'https://whatsthatflower.com';

/** Languages with path prefixes and SEO shells. English is unprefixed. Keep in sync with scripts/generate_seo.js. */
export const INDEXED_LANGS = ['en', 'sk', 'de', 'fr', 'cs', 'pl', 'ru', 'es', 'pt', 'ja', 'it', 'nl', 'uk', 'hu', 'da', 'sv', 'no', 'fi', 'et', 'lv', 'lt', 'hr', 'sl', 'sr', 'bg', 'ro', 'hi', 'ko', 'zh', 'zh-hans', 'fa', 'he', 'ar', 'id', 'tr'];
export const PATH_LANGS = INDEXED_LANGS.filter((code) => code !== 'en');

/** BCP 47 tag for alternate links. Path codes stay short. Traditional Chinese is zh-Hant; Simplified is zh-Hans. */
export function hreflangOf(code) {
  if (code === 'zh') return 'zh-Hant';
  if (code === 'zh-hans') return 'zh-Hans';
  return code;
}

const LANG_COOKIE = 'wtf-lang';

export function normPath(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

export function normalizeLang(code, supported) {
  if (!code) return 'en';
  const raw = String(code);
  // Before the hyphen strip, or zh-hans would collapse to Traditional zh.
  const folded = raw.toLowerCase().replace(/_/g, '-');
  if (
    folded === 'zh-hans' ||
    folded.startsWith('zh-hans-') ||
    folded === 'zh-cn' ||
    folded === 'zh-sg'
  ) {
    return supported && !supported['zh-hans'] ? 'en' : 'zh-hans';
  }
  if (
    folded === 'zh-hant' ||
    folded.startsWith('zh-hant-') ||
    folded === 'zh-tw' ||
    folded === 'zh-hk' ||
    folded === 'zh-mo'
  ) {
    return supported && !supported.zh ? 'en' : 'zh';
  }
  let lang = raw;
  if (lang.indexOf('-') > 0) lang = lang.slice(0, lang.indexOf('-'));
  if (lang === 'nb' || lang === 'nn') lang = 'no';
  if (supported && !supported[lang]) return 'en';
  return lang;
}

export function langFromPath(pathname) {
  const first = normPath(pathname).split('/').filter(Boolean)[0];
  if (first && PATH_LANGS.includes(first)) return first;
  return 'en';
}

export function decodeRouteParam(value) {
  try {
    return decodeURIComponent(value);
  } catch (err) {
    return value == null ? '' : String(value);
  }
}

export function contentPath(pathname) {
  const norm = normPath(pathname);
  const parts = norm.split('/').filter(Boolean);
  if (parts[0] && PATH_LANGS.includes(parts[0])) {
    const rest = parts.slice(1);
    return rest.length ? '/' + rest.join('/') : '/';
  }
  return norm;
}

const STATIC_ROUTES = new Set([
  'identify',
  'about',
  'privacy',
  'families',
  'genera',
  'tree',
  'translate_flower',
  'translate_app',
]);
const PARAM_ROUTES = new Set(['family', 'genus', 'list', 'plant']);

export function isKnownRoute(pathname) {
  const norm = normPath(pathname);
  const rawParts = norm.split('/').filter(Boolean);
  const withoutEn = rawParts[0] === 'en' ? '/' + rawParts.slice(1).join('/') : norm;
  const parts = contentPath(withoutEn).split('/').filter(Boolean);
  if (!parts.length) return true;
  if (parts.length === 1) return STATIC_ROUTES.has(parts[0]);
  if (parts.length === 2) return PARAM_ROUTES.has(parts[0]);
  return false;
}

export function withLang(path, lang) {
  const raw = path || '/';
  const qIndex = raw.indexOf('?');
  let pathname = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
  const extra = qIndex >= 0 ? raw.slice(qIndex + 1) : '';
  const params = new URLSearchParams(extra);
  params.delete('lang');
  if (!pathname.startsWith('/')) pathname = '/' + pathname;
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1);
  const code = lang || 'en';
  let body = pathname;
  if (PATH_LANGS.includes(code)) {
    body = pathname === '/' ? '/' + code : '/' + code + pathname;
  }
  if (body !== '/') body += '/';
  const q = params.toString();
  return q ? `${body}?${q}` : body;
}

export function plantPath(name, lang) {
  return withLang(`/plant/${encodeURIComponent(name)}`, lang);
}

export function familyPath(family, lang) {
  return withLang(`/family/${encodeURIComponent(family)}`, lang);
}

export function genusPath(genus, lang) {
  return withLang(`/genus/${encodeURIComponent(genus)}`, lang);
}

export function treePath(name, lang) {
  const base = withLang('/tree', lang);
  if (!name) return base;
  return `${base}#${encodeURIComponent(name)}`;
}

export function listPath(name, lang) {
  return withLang(`/list/${encodeURIComponent(name)}`, lang);
}

export function detectLang(pathname, search, supported) {
  const fromPath = langFromPath(pathname);
  if (fromPath !== 'en') return fromPath;
  const params = new URLSearchParams(search || '');
  const q = params.get('lang');
  if (q) return normalizeLang(q, supported);
  return 'en';
}

export function canonicalUrl(pathname, lang) {
  const code = INDEXED_LANGS.includes(lang) ? lang : 'en';
  const path = withLang(contentPath(pathname), code);
  if (path === '/') return SITE_ORIGIN + '/';
  return SITE_ORIGIN + path.replace(/\/+$/, '') + '/';
}

export function hreflangUrls(pathname) {
  const rest = contentPath(pathname);
  const urls = {};
  INDEXED_LANGS.forEach((code) => {
    urls[hreflangOf(code)] = canonicalUrl(rest, code);
  });
  urls['x-default'] = urls.en;
  return urls;
}

export function readLangCookie() {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(/(?:^|; )wtf-lang=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

export function writeLangCookie(lang) {
  if (typeof document === 'undefined' || !lang) return;
  document.cookie = `${LANG_COOKIE}=${encodeURIComponent(lang)}; Max-Age=31536000; Path=/; SameSite=Lax`;
}

function parseApg(apg) {
  const ranks = [];
  if (!apg) return ranks;
  Object.keys(apg)
    .sort()
    .forEach((key) => {
      const label = key.includes('_') ? key.slice(key.indexOf('_') + 1) : key;
      ranks.push({ key, label, value: apg[key] });
    });
  return ranks;
}

/** APG path from highest rank to genus. Order, family, and genus stay in the list. */
export function fullApgRanks(apg) {
  return parseApg(apg)
    .slice()
    .sort((a, b) => {
      const na = parseInt(a.key, 10);
      const nb = parseInt(b.key, 10);
      if (Number.isNaN(na) || Number.isNaN(nb)) return String(a.key).localeCompare(String(b.key));
      return nb - na;
    });
}

function synonymList(ipni) {
  if (Array.isArray(ipni)) return ipni;
  if (ipni && typeof ipni === 'object') return Object.values(ipni);
  return [];
}

function synonymLabel(syn) {
  return [syn && syn.name, syn && syn.suffix].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

export function mergeSynonyms(plant, ipni, acceptedName) {
  const accepted = String(acceptedName || '').replace(/\s+/g, ' ').trim();
  const fromIpni = synonymList(ipni).filter((s) => {
    const label = synonymLabel(s);
    return label && label !== accepted;
  });
  const byLabel = new Map();
  const byBareName = new Map();
  fromIpni.forEach((s) => {
    const label = synonymLabel(s);
    if (!byLabel.has(label)) byLabel.set(label, s);
    if (!(s.suffix || '').trim() && s.name && !byBareName.has(s.name)) byBareName.set(s.name, s);
  });
  const seen = new Set();
  const merged = [];
  const push = (s) => {
    const label = synonymLabel(s);
    if (!label || label === accepted || seen.has(label)) return;
    seen.add(label);
    merged.push(s);
  };
  ((plant && plant.synonyms) || []).filter(Boolean).forEach((raw) => {
    const label = String(raw).replace(/\s+/g, ' ').trim();
    if (!label || label === accepted) return;
    push(byLabel.get(label) || byBareName.get(label) || { name: label });
  });
  fromIpni.forEach(push);
  return merged;
}

export function rankValue(apg, suffix) {
  if (!apg) return '';
  const hit = Object.keys(apg).find((key) => key.endsWith('_' + suffix) || key === suffix);
  return hit ? apg[hit] : '';
}

export function displayName(label, fallback) {
  return (label || fallback || '').trim();
}

export { spokenName } from './spokenName.mjs';

export function genusOf(name) {
  if (!name) return '';
  return name.split(' ')[0];
}

function countByKey(headers, keyOf) {
  const map = {};
  (headers || []).forEach((h) => {
    const key = keyOf(h);
    if (!key) return;
    map[key] = (map[key] || 0) + 1;
  });
  return Object.keys(map).map((name) => ({ name, count: map[name] }));
}

export function countByFamily(headers) {
  return countByKey(headers, (h) => h.family);
}

export function countByGenus(headers) {
  return countByKey(headers, (h) => genusOf(h.name));
}

export function formatHeight(from, to, lang) {
  if (from == null && to == null) return '';
  const a = from || 0;
  const b = to || 0;
  if (a >= 100 || b >= 100) {
    const fmt = (n) => (n / 100).toLocaleString(lang || 'en', { maximumFractionDigits: 1 });
    return `${fmt(a)}–${fmt(b)} m`;
  }
  return `${a}–${b} cm`;
}

function monthName(month, lang) {
  if (!month) return '';
  return new Date(2000, month - 1, 1).toLocaleString(lang || 'en', { month: 'long' });
}

export function formatFlowering(from, to, lang) {
  if (!from && !to) return '';
  const a = monthName(from, lang);
  const b = monthName(to, lang);
  if (a && b && a !== b) return `${a}–${b}`;
  return a || b;
}

export function toxicityLabel(cls, t) {
  if (cls === 1) return t.toxicity_high;
  if (cls === 2) return t.toxicity_low;
  return t.toxicity_none;
}

export function headerPlateRel(header) {
  if (header && header.illustrationUrl) return header.illustrationUrl;
  return illustrationFromHeaderUrl(header && header.url);
}

export function youtubeId(url) {
  if (!url) return '';
  const m = String(url).match(/(?:youtu\.be\/|v=)([\w-]+)/);
  return m ? m[1] : '';
}

function observationTime(obs) {
  if (!obs) return null;
  if (obs.date && typeof obs.date.time === 'number') return obs.date.time;
  if (typeof obs.time === 'number') return obs.time;
  return null;
}

export function formatObsWhen(obs, lang) {
  const ms = observationTime(obs);
  if (!ms) return '';
  return new Date(ms).toLocaleString(lang || 'en', { month: 'short', year: 'numeric' });
}

export function publicObservations(list) {
  if (!list) return [];
  const rows = Array.isArray(list) ? list.filter(Boolean) : Object.keys(list).map((k) => list[k]);
  return rows
    .filter((row) => row && row.status === 'public' && row.photoPaths && row.photoPaths.length)
    .sort((a, b) => (observationTime(b) || 0) - (observationTime(a) || 0));
}

export function countByCountry(rows, lang) {
  const map = {};
  rows.forEach((row) => {
    const code = row.country;
    if (!code) return;
    const name = countryName(code, lang);
    map[name] = (map[name] || 0) + 1;
  });
  return Object.keys(map)
    .map((name) => ({ name, count: map[name] }))
    .sort((a, b) => b.count - a.count);
}

const RECENT_COUNT = 7;

function isYmd(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function plantIdsFromList(list) {
  if (!list) return [];
  if (Array.isArray(list)) {
    return list.map((value, index) => (value ? index : null)).filter((id) => id != null);
  }
  return Object.keys(list)
    .filter((key) => list[key])
    .map((key) => Number(key))
    .filter((id) => !Number.isNaN(id));
}

/** Custom-list values of 1900–2100 are designation years; `1` is presence-only. */
function isCustomListYear(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1900 && value <= 2100;
}

export function plantYearsFromList(list) {
  const years = {};
  if (!list || typeof list !== 'object' || Array.isArray(list)) return years;
  Object.keys(list).forEach((key) => {
    if (isCustomListYear(list[key])) years[Number(key)] = list[key];
  });
  return years;
}

/** A state name. Numeric strings such as "2024" stay membership values. */
function isStateName(value) {
  return typeof value === 'string' && /[A-Za-z]/.test(value) && value.trim();
}

/** State names on one plant. A string is one state. A map’s keys are several. */
export function stateLabels(value) {
  if (isStateName(value)) return [value.trim()];
  if (Array.isArray(value)) {
    return value.filter(isStateName).map((name) => name.trim());
  }
  if (!value || typeof value !== 'object') return [];
  return Object.keys(value)
    .filter((key) => isStateName(key) && value[key])
    .map((key) => key.trim())
    .sort((a, b) => a.localeCompare(b, 'en'));
}

/** Plant id to the state names stored on that id. */
export function plantStatesFromList(list) {
  const states = {};
  if (!list || typeof list !== 'object' || Array.isArray(list)) return states;
  Object.keys(list).forEach((key) => {
    const labels = stateLabels(list[key]);
    if (labels.length) states[Number(key)] = labels;
  });
  return states;
}

function genusKey(key) {
  const name = String(key || '').trim();
  if (!name || /^\d+$/.test(name)) return '';
  if (!/[A-Za-z]/.test(name)) return '';
  return name;
}

/**
 * Genus designations beside `list`. One state, a map of states, a year, or
 * membership. Numeric keys are ignored so they cannot be mistaken for plant ids.
 */
export function genusMarksFromList(genera) {
  if (!genera || typeof genera !== 'object' || Array.isArray(genera)) return [];
  const marks = [];
  Object.keys(genera)
    .map((key) => ({ key, name: genusKey(key) }))
    .filter((row) => row.name && genera[row.key] != null && genera[row.key] !== false)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .forEach((row) => {
      const value = genera[row.key];
      if (typeof value === 'string' && !value.trim()) return;
      if (value && typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length) return;
      const states = stateLabels(value);
      if (states.length) {
        states.forEach((state) => marks.push({ genus: row.name, state }));
        return;
      }
      if (isCustomListYear(value)) {
        marks.push({ genus: row.name, year: value });
        return;
      }
      marks.push({ genus: row.name });
    });
  return marks;
}

/** Family of a genus from any catalog header in that genus. */
export function familyOfGenus(genus, headersById) {
  const header = representativeOfGenus(genus, headersById);
  return (header && header.family) || '';
}

/** One species plate stands for the genus. Names are the chosen portraits. */
const GENUS_SAMPLE = {
  Crataegus: 'Crataegus monogyna',
  Iris: 'Iris versicolor',
  Lupinus: 'Lupinus texensis',
  Magnolia: 'Magnolia grandiflora',
  Malus: 'Malus sylvestris',
  Paeonia: 'Paeonia officinalis',
  Rosa: 'Rosa gallica',
  Viola: 'Viola riviniana',
};

function headersInGenus(genus, headersById) {
  if (!genus || !headersById) return [];
  const rows = Array.isArray(headersById) ? headersById : Object.values(headersById);
  return rows.filter((header) => header && header.name && genusOf(header.name) === genus);
}

/** Catalog header whose plate represents [genus]. Null when the genus is absent. */
export function representativeOfGenus(genus, headersById) {
  const rows = headersInGenus(genus, headersById);
  if (!rows.length) return null;
  const wanted = GENUS_SAMPLE[genus];
  if (wanted) {
    const chosen = rows.find((header) => header.name === wanted);
    if (chosen) return chosen;
  }
  return rows.find((header) => header.illustrationUrl || header.url) || rows[0];
}

function headerAtId(headersById, id) {
  if (!headersById) return null;
  return headersById[id] || headersById[String(id)] || null;
}

/** Newest catalog adds from lists_custom/new, newest date first. */
export function recentAddsFromLists(raw, headersById, count = RECENT_COUNT) {
  const days = [];
  Object.keys(raw || {}).forEach((date) => {
    if (!isYmd(date)) return;
    const rec = raw[date] && typeof raw[date] === 'object' ? raw[date] : {};
    const list = rec.list != null ? rec.list : rec;
    const ids = plantIdsFromList(list);
    if (!ids.length) return;
    const time = typeof rec.time === 'number' ? rec.time : 0;
    days.push({ date, time, ids });
  });
  days.sort((a, b) => {
    if (a.time !== b.time) return a.time - b.time;
    return b.date.localeCompare(a.date);
  });

  const picked = [];
  const seen = new Set();
  for (let i = 0; i < days.length; i++) {
    const day = days[i];
    const ids = day.ids.slice().sort((a, b) => b - a);
    for (let j = 0; j < ids.length; j++) {
      const id = ids[j];
      if (seen.has(id)) continue;
      const header = headerAtId(headersById, id);
      if (!header || !header.name) continue;
      seen.add(id);
      picked.push({ ...header, addedDate: day.date });
      if (picked.length >= count) return picked;
    }
  }
  return picked;
}

export function headersForIds(ids, headersById) {
  return (ids || [])
    .map((id) => headerAtId(headersById, id))
    .filter((header) => header && header.name);
}

function genusCover(genus, headersById) {
  const plate = representativeOfGenus(genus, headersById);
  if (plate && (plate.illustrationUrl || plate.url)) {
    return { ...plate, name: genus };
  }
  return {
    name: genus,
    family: familyOfGenus(genus, headersById),
    familyIcon: true,
  };
}

function pickListCover(ids, headersById, icon, list, genera) {
  const states = plantStatesFromList(list);
  const genusMarks = genusMarksFromList(genera);
  const marked = [];
  Object.keys(states).forEach((id) => {
    if (!headerAtId(headersById, id)) return;
    states[id].forEach((state) => marked.push({ id: Number(id), state }));
  });
  const headers = headersForIds(ids, headersById);
  if (marked.length || !headers.length) {
    genusMarks.forEach((mark) => {
      if (mark.state) marked.push({ genus: mark.genus, state: mark.state });
    });
  }
  if (marked.length) {
    marked.sort((a, b) => {
      const byState = a.state.localeCompare(b.state, 'en');
      if (byState) return byState;
      if (a.genus && b.genus) return a.genus.localeCompare(b.genus, 'en');
      if (a.genus) return 1;
      if (b.genus) return -1;
      return a.id - b.id;
    });
    const first = marked[0];
    if (first.genus) return genusCover(first.genus, headersById);
    const header = headerAtId(headersById, first.id);
    if (header && header.name) return header;
  }
  const years = plantYearsFromList(list);
  const yearIds = Object.keys(years)
    .map(Number)
    .filter((id) => years[id]);
  yearIds.sort((a, b) => years[b] - years[a] || a - b);
  let bestYear = null;
  let bestHeader = null;
  if (yearIds.length) {
    bestYear = years[yearIds[0]];
    bestHeader = headerAtId(headersById, yearIds[0]);
  }
  let bestGenus = null;
  genusMarks.forEach((mark) => {
    if (!mark.year) return;
    if (bestYear == null || mark.year > bestYear) {
      bestYear = mark.year;
      bestHeader = null;
      bestGenus = mark.genus;
    }
  });
  if (bestGenus) return genusCover(bestGenus, headersById);
  if (bestHeader && bestHeader.name) return bestHeader;
  if (!headers.length) return null;
  if (icon) {
    const match = headers.find((header) => header.family === icon);
    if (match) return match;
  }
  return headers[0];
}

function listSourceUrl(rec) {
  if (!rec || typeof rec.sourceUrl !== 'string') return '';
  return rec.sourceUrl.trim();
}

/** Editorial lists for one UI language from lists_custom/by language/{lang}. */
export function customListsFromRaw(raw, headersById, lang) {
  if (!raw || typeof raw !== 'object') return [];
  return Object.keys(raw)
    .map((name) => {
      const rec = raw[name] && typeof raw[name] === 'object' ? raw[name] : {};
      const ids = plantIdsFromList(rec.list);
      const items = headersForIds(ids, headersById);
      const states = plantStatesFromList(rec.list);
      const genusMarks = genusMarksFromList(rec.genera);
      const stateCount = ids.reduce((sum, id) => {
        const labels = states[id];
        if (!labels || !labels.length || !headerAtId(headersById, id)) return sum;
        return sum + labels.length;
      }, 0);
      return {
        name,
        icon: rec.icon || '',
        sourceUrl: listSourceUrl(rec),
        parameter: listParameter(rec),
        hasYear: listHasYear(rec.list) || genusMarks.some((mark) => mark.year),
        ids,
        count: (stateCount || items.length) + genusMarks.length,
        cover: pickListCover(ids, headersById, rec.icon, rec.list, rec.genera),
      };
    })
    .filter((row) => row.count > 0)
    .sort((a, b) => compareCustomLists(a, b, lang));
}

function listParameter(rec) {
  if (!rec || typeof rec.parameter !== 'string') return '';
  return rec.parameter.trim();
}

function listHasYear(list) {
  return Object.keys(plantYearsFromList(list)).length > 0;
}

/** Sourced lists, then a year or other parameter, then the title. */
export function compareCustomLists(a, b, lang) {
  const rank = (row) => {
    if (row.sourceUrl) return 0;
    if (row.parameter || row.hasYear) return 1;
    return 2;
  };
  const byRank = rank(a) - rank(b);
  if (byRank) return byRank;
  const locale = lang || 'en';
  const key = (row) => row.parameter || row.name;
  const byKey = key(a).localeCompare(key(b), locale);
  if (byKey) return byKey;
  return a.name.localeCompare(b.name, locale);
}

export function groupByAddedDate(items) {
  const groups = [];
  (items || []).forEach((item) => {
    const date = item.addedDate || '';
    const last = groups[groups.length - 1];
    if (last && last.date === date) {
      last.items.push(item);
    } else {
      groups.push({ date, items: [item] });
    }
  });
  return groups;
}

function localYmd(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftYmd(ymd, days) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  if (!y || !m || !d) return '';
  return localYmd(new Date(y, m - 1, d + days));
}

export function formatAddedDate(iso, lang, t, now) {
  if (!iso) return '';
  const today = localYmd(now || new Date());
  if (iso === today) return t.today;
  if (iso === shiftYmd(today, -1)) return t.yesterday;
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return iso;
  try {
    return new Date(y, m - 1, d).toLocaleDateString(lang || 'en', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch (err) {
    return iso;
  }
}

function withId(header, fallbackId) {
  if (!header || !header.name) return null;
  const rawId = header.id != null ? header.id : fallbackId;
  const id = typeof rawId === 'number' ? rawId : Number(rawId);
  return {
    ...header,
    id: Number.isNaN(id) ? fallbackId : id,
  };
}

export function catalogHold(status, t) {
  if (status === 'error') return t.catalog_unavailable;
  if (status === 'loading') return t.loading;
  return null;
}

export function compactHeaders(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((header, index) => withId(header, index)).filter(Boolean);
  }
  return Object.keys(raw)
    .map((key) => withId(raw[key], key))
    .filter(Boolean);
}

export function indexHeadersById(headers) {
  const map = {};
  (headers || []).forEach((header) => {
    if (!header || header.id == null) return;
    map[header.id] = header;
  });
  return map;
}

function sourceHost(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch (err) {
    return href || '';
  }
}

export function sourceLabel(href) {
  const host = sourceHost(href);
  const info = lookupSourceHost(host);
  return info.name || host;
}

const SOURCE_HOSTS = [
  ['powo.science.kew.org', 'Plants of the World Online', 'name'],
  ['ipni.org', 'IPNI', 'name'],
  ['gbif.org', 'GBIF', 'name'],
  ['wikidata.org', 'Wikidata', 'name'],
  ['plants.usda.gov', 'USDA PLANTS', 'name'],
  ['species.wikimedia.org', 'Wikispecies', 'name'],
  ['commons.wikimedia.org', 'Wikimedia Commons', 'images'],
  ['botanicalillustrations.org', 'Botanical Illustrations', 'images'],
  ['wikipedia.org', 'Wikipedia', 'text'],
  ['pfaf.org', 'Plants For A Future', 'text'],
  ['rhs.org.uk', 'Royal Horticultural Society', 'text'],
  ['liliumspeciesfoundation.org', 'Lilium Species Foundation', 'text'],
  ['luontoportti.com', 'NatureGate / Luontoportti', 'text'],
  ['missouriplants.com', 'Missouri Plants', 'text'],
  ['botany.cz', 'BOTANY.cz', 'text'],
  ['gd.eppo.int', 'EPPO Global Database', 'text'],
  ['efloras.org', 'eFloras', 'text'],
  ['temperate.theferns.info', 'Useful Temperate Plants', 'text'],
  ['gobotany.nativeplanttrust.org', 'Go Botany', 'text'],
  ['flora.org.il', 'Flora of Israel Online', 'text'],
  ['pacificbulbsociety.org', 'Pacific Bulb Society', 'text'],
  ['onrockgarden.com', 'Ontario Rock Garden & Hardy Plant Society', 'text'],
  ['loki-schmidt-stiftung.de', 'Loki Schmidt Stiftung', 'text'],
  ['baum-des-jahres.de', 'Dr. Silvius Wodarz Stiftung', 'text'],
  ['orchideen-deutschlands.de', 'Arbeitskreise Heimische Orchideen', 'text'],
];

function hostEndsWith(host, domain) {
  return host === domain || (host && host.endsWith('.' + domain));
}

function lookupSourceHost(host) {
  for (let i = 0; i < SOURCE_HOSTS.length; i++) {
    if (hostEndsWith(host, SOURCE_HOSTS[i][0])) {
      return { name: SOURCE_HOSTS[i][1], group: SOURCE_HOSTS[i][2], known: true };
    }
  }
  return { name: host || '', group: '', known: false };
}

function pushSource(bucket, seen, item) {
  if (!item || !item.href) return;
  const key = item.key || item.href;
  if (seen.has(key)) return;
  seen.add(key);
  bucket.push(item);
}

/**
 * Group citations: name records (POWO, GBIF, Wikidata, USDA), text floras, images.
 * Commons file URLs collapse to one Commons link.
 */
export function collectPlantSources(plant, text) {
  const name = [];
  const written = [];
  const images = [];
  const seen = new Set();
  const p = plant || {};
  const tx = text || {};
  const wikiLinks = p.wikilinks || {};

  if (p.ipniId) {
    pushSource(name, seen, {
      href: POWO_TAXON + p.ipniId,
      name: 'Plants of the World Online',
      detail: 'Kew · IPNI ' + p.ipniId,
      key: 'powo',
    });
  }
  if (p.gbifId) {
    pushSource(name, seen, {
      href: GBIF_TAXON + p.gbifId,
      name: 'GBIF',
      detail: String(p.gbifId),
      key: 'gbif',
    });
  }
  if (wikiLinks.data) {
    const qid = String(wikiLinks.data).split('/').pop();
    pushSource(name, seen, {
      href: wikiLinks.data,
      name: 'Wikidata',
      detail: qid,
      key: 'wikidata',
    });
  }
  if (p.usdaId) {
    pushSource(name, seen, {
      href: USDA_PLANTS + encodeURIComponent(p.usdaId),
      name: 'USDA PLANTS',
      detail: p.usdaId,
      key: 'usda',
    });
  }
  if (wikiLinks.species) {
    pushSource(name, seen, {
      href: wikiLinks.species,
      name: 'Wikispecies',
      key: 'wikispecies',
    });
  }
  if (tx.wikipedia) {
    pushSource(written, seen, {
      href: tx.wikipedia,
      name: 'Wikipedia',
      key: 'wikipedia',
    });
  }
  if (wikiLinks.commons) {
    pushSource(images, seen, {
      href: wikiLinks.commons,
      name: 'Wikimedia Commons',
      kind: 'photographs',
      key: 'commons',
    });
  }

  function ingest(href, fallbackGroup) {
    if (!href) return;
    const host = sourceHost(href);
    const info = lookupSourceHost(host);
    const group = info.known ? info.group : fallbackGroup;
    if (group === 'name') {
      if (
        hostEndsWith(host, 'powo.science.kew.org') ||
        hostEndsWith(host, 'ipni.org') ||
        hostEndsWith(host, 'gbif.org') ||
        hostEndsWith(host, 'wikidata.org') ||
        hostEndsWith(host, 'plants.usda.gov') ||
        hostEndsWith(host, 'species.wikimedia.org')
      ) {
        return;
      }
      pushSource(name, seen, { href, name: info.name || host, key: 'host:' + host });
      return;
    }
    if (group === 'images') {
      const isCommons = hostEndsWith(host, 'commons.wikimedia.org');
      pushSource(images, seen, {
        href: isCommons && wikiLinks.commons ? wikiLinks.commons : href,
        name: info.known ? info.name : host,
        kind: isCommons ? 'photographs' : hostEndsWith(host, 'botanicalillustrations.org') ? 'plate' : '',
        key: isCommons ? 'commons' : 'host:' + host,
      });
      return;
    }
    const isWiki = hostEndsWith(host, 'wikipedia.org');
    pushSource(written, seen, {
      href,
      name: info.known ? info.name : host,
      key: isWiki ? 'wikipedia' : 'host:' + host,
    });
  }

  (tx.sourceUrls || []).forEach((href) => ingest(href, 'text'));
  (p.sourceUrls || []).forEach((href) => ingest(href, 'images'));

  return { name, text: written, images };
}
