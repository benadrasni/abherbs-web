#!/usr/bin/env node
/**
 * After Vite build: sitemap index + unique HTML shells for plant/family/genus URLs.
 * Indexed languages (keep in sync with src/lib.js INDEXED_LANGS): en unprefixed, others /{lang}/.
 * Hreflang stays on the HTML shells. The sitemap lists each page URL once.
 * Google allows 50,000 URLs and 50 MB per file, so the list is split under sitemap.xml.
 */
const fs = require('fs');
const path = require('path');

const SITE = 'https://whatsthatflower.com';
// Stay under Google's 50,000 URLs and 50 MB per sitemap file.
const SITEMAP_URL_LIMIT = 45000;
const { appleSmartBanner } = require('../src/appLink.mjs');
const APP = "What's that flower?";
const DB = 'https://abherbs-backend.firebaseio.com';
const PHOTO = 'https://storage.googleapis.com/abherbs-resources/photos/';
const ROOT = path.join(__dirname, '..');
const BUILD = path.join(ROOT, 'build');
const INDEXED_LANGS = ['en', 'sk', 'de', 'fr', 'cs', 'pl', 'ru', 'es', 'pt', 'ja', 'it', 'nl', 'uk', 'hu', 'da', 'sv', 'no', 'fi', 'et', 'lv', 'lt', 'hr', 'sl', 'sr', 'bg', 'ro', 'hi', 'ko', 'zh', 'zh-hans', 'fa', 'he', 'ar', 'id', 'tr'];
const OG_LOCALE = {
  en: 'en_US',
  sk: 'sk_SK',
  de: 'de_DE',
  fr: 'fr_FR',
  cs: 'cs_CZ',
  pl: 'pl_PL',
  ru: 'ru_RU',
  es: 'es_ES',
  pt: 'pt_PT',
  ja: 'ja_JP',
  it: 'it_IT',
  nl: 'nl_NL',
  uk: 'uk_UA',
  hu: 'hu_HU',
  da: 'da_DK',
  sv: 'sv_SE',
  no: 'nb_NO',
  fi: 'fi_FI',
  et: 'et_EE',
  lv: 'lv_LV',
  lt: 'lt_LT',
  hr: 'hr_HR',
  sl: 'sl_SI',
  sr: 'sr_RS',
  bg: 'bg_BG',
  ro: 'ro_RO',
  hi: 'hi_IN',
  ko: 'ko_KR',
  zh: 'zh_TW',
  'zh-hans': 'zh_CN',
  fa: 'fa_IR',
  he: 'he_IL',
  ar: 'ar_EG',
  id: 'id_ID',
  tr: 'tr_TR',
};
const RTL_LANGS = new Set(['ar', 'fa', 'he']);

function hreflangOf(code) {
  if (code === 'zh') return 'zh-Hant';
  if (code === 'zh-hans') return 'zh-Hans';
  return code;
}
const locales = require('../src/locales.json');

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function localeOf(lang) {
  return Object.assign({}, locales.en || {}, locales[lang] || {});
}

function t(lang, key) {
  const cat = localeOf(lang);
  if (cat[key] != null) return cat[key];
  return key;
}

function pluralCategory(lang, n) {
  const code = lang === 'no' ? 'nb' : lang || 'en';
  try {
    return new Intl.PluralRules(code).select(Number(n));
  } catch (err) {
    return Number(n) === 1 ? 'one' : 'other';
  }
}

function plantsCount(lang, n) {
  const count = Number(n);
  const cat = pluralCategory(lang, count);
  const order = {
    zero: ['plants_count_zero', 'plants_count_other'],
    one: ['plants_count_one', 'plants_count_other'],
    two: ['plants_count_two', 'plants_count_few', 'plants_count_other'],
    few: ['plants_count_few', 'plants_count_other'],
    many: ['plants_count_many', 'plants_count_other'],
    other: ['plants_count_other'],
  };
  const keys = order[cat] || order.other;
  const own = (lang && locales[lang]) || {};
  let template = null;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const candidate = !lang || lang === 'en' ? (locales.en || {})[key] : own[key];
    if (candidate == null) continue;
    if (count !== 1 && key === 'plants_count_one' && !String(candidate).includes('{n}')) {
      continue;
    }
    template = candidate;
    break;
  }
  if (template == null) template = t(lang, 'plants_count_other');
  const locale = lang === 'no' ? 'nb' : lang || 'en';
  const formatted = Number.isFinite(count) ? count.toLocaleString(locale) : String(n);
  return String(template).replace('{n}', formatted);
}

function stripText(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pageUrl(lang, parts) {
  const segs = lang && lang !== 'en' ? [lang].concat(parts) : parts;
  if (!segs.length) return SITE + '/';
  return SITE + '/' + segs.map((part) => encodeURIComponent(part)).join('/') + '/';
}

function hreflangTags(parts) {
  return INDEXED_LANGS.map(
    (lang) =>
      '<link rel="alternate" hreflang="' + hreflangOf(lang) + '" href="' + escapeHtml(pageUrl(lang, parts)) + '">'
  ).concat([
    '<link rel="alternate" hreflang="x-default" href="' + escapeHtml(pageUrl('en', parts)) + '">',
  ]);
}

function displayName(label, fallback) {
  return String(label || fallback || '').trim();
}

function namedRows(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw)
    ? raw.map((row, index) => (row && row.name ? { ...row, id: row.id != null ? row.id : index } : null))
    : Object.keys(raw).map((key) => {
        const row = raw[key];
        if (!row || !row.name) return null;
        return { ...row, id: row.id != null ? row.id : key };
      });
  return list.filter(Boolean);
}

function catalogCovers(rows, expectedCount) {
  const n = rows.length;
  if (!n) return false;
  if (expectedCount == null || expectedCount === '') return n >= 1000;
  const count = Number(expectedCount);
  if (Number.isNaN(count)) return n >= 1000;
  return n >= count;
}

function plateUrl(header) {
  const rel = (header && header.illustrationUrl) || '';
  if (rel) return PHOTO + rel;
  const fallback = header && header.url;
  if (!fallback) return '';
  const parts = String(fallback).split('/');
  if (parts.length < 3) return '';
  return PHOTO + parts.slice(0, 3).join('/') + '/' + parts[2] + '.webp';
}

function labelFor(header, labels) {
  if (!labels || header.id == null) return header && header.name;
  const id = header.id;
  const row = Array.isArray(labels) ? labels[id] : labels[id] != null ? labels[id] : labels[String(id)];
  return row || header.name;
}

function genusOf(name) {
  if (!name) return '';
  return String(name).split(' ')[0];
}

function safeSegment(name) {
  const value = String(name || '');
  if (!value || value.includes('..') || value.includes('/') || value.includes('\\')) {
    throw new Error('unsafe path segment: ' + value);
  }
  return value;
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed ' + url + ': ' + res.status);
  return res.json();
}

function stripSeo(html) {
  return String(html || '')
    .replace(/<link rel="canonical"[^>]*>/g, '')
    .replace(/<link rel="alternate" hreflang="[^"]+"[^>]*>/g, '')
    .replace(/<meta name="robots"[^>]*>/g, '')
    .replace(/<meta property="og:[^"]+"[^>]*>/g, '')
    .replace(/<meta name="twitter:[^"]+"[^>]*>/g, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace(/<div id="root"><\/div><noscript>[\s\S]*?<\/noscript>/g, '<div id="root"></div>');
}

function notFoundCopy(lang) {
  const code = lang || 'en';
  const app = t(code, 'app_name') || APP;
  const heading = t(code, 'page_not_found') || 'Page not found';
  const title = heading + ' — ' + app;
  const description = (heading + ' ' + (t(code, 'seo_home') || app)).trim().slice(0, 240);
  return {
    lang: hreflangOf(code),
    dir: RTL_LANGS.has(code) ? 'rtl' : 'ltr',
    heading,
    title,
    description,
  };
}

function notFoundInlineScript() {
  const byPrefix = {};
  INDEXED_LANGS.forEach((code) => {
    if (code === 'en') return;
    const copy = notFoundCopy(code);
    byPrefix[code] = [copy.lang, copy.dir, copy.title, copy.description];
  });
  const data = JSON.stringify(byPrefix).replace(/</g, '\\u003c');
  return (
    '<script>(function(){var m=' +
    data +
    ';var seg=(location.pathname.split("/")[1]||"").toLowerCase();var e=m[seg];if(!e)return;' +
    'var d=document.documentElement;d.lang=e[0];d.dir=e[1];document.title=e[2];' +
    'var meta=document.querySelector(\'meta[name="description"]\');if(meta)meta.setAttribute("content",e[3]);' +
    '})();</script>'
  );
}

function notFoundHtml(template, lang = 'en') {
  const copy = notFoundCopy(lang);
  const title = escapeHtml(copy.title);
  const description = escapeHtml(copy.description);
  const headExtra = '<meta name="robots" content="noindex">' + (lang === 'en' ? notFoundInlineScript() : '');
  return stripSeo(template)
    .replace(/<html lang="[^"]*"(?: dir="[^"]*")?>/, '<html lang="' + copy.lang + '" dir="' + copy.dir + '">')
    .replace(/<title>[^<]*<\/title>/, '<title>' + title + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + description + '">')
    .replace('</head>', headExtra + '</head>')
    .replace(
      '<div id="root"></div>',
      '<div id="root"></div><noscript><h1>' + escapeHtml(copy.heading) + '</h1><p>' + description + '</p></noscript>'
    );
}

function inject(template, opts) {
  const title = escapeHtml(opts.title);
  const description = escapeHtml((opts.description || '').slice(0, 240));
  const url = escapeHtml(opts.url);
  const lang = opts.lang || 'en';
  const htmlLang = hreflangOf(lang);
  const htmlDir = RTL_LANGS.has(lang) ? 'rtl' : 'ltr';
  let html = template.replace(
    /<html lang="[^"]*"(?: dir="[^"]*")?>/,
    '<html lang="' + htmlLang + '" dir="' + htmlDir + '">'
  );
  html = html.replace(
    /<meta name="apple-itunes-app" content="[^"]*">/,
    '<meta name="apple-itunes-app" content="' + escapeHtml(appleSmartBanner(opts.url)) + '">'
  );
  html = html.replace(/<title>[^<]*<\/title>/, '<title>' + title + '</title>');
  html = html.replace(
    /<meta name="description" content="[^"]*">/,
    '<meta name="description" content="' + description + '">'
  );
  const extra = [
    '<link rel="canonical" href="' + url + '">',
  ]
    .concat(opts.hreflang === false ? [] : hreflangTags(opts.parts || []))
    .concat([
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="' + escapeHtml(t(lang, 'app_name') || APP) + '">',
      '<meta property="og:locale" content="' + (OG_LOCALE[lang] || 'en_US') + '">',
      '<meta property="og:title" content="' + title + '">',
      '<meta property="og:description" content="' + description + '">',
      '<meta property="og:url" content="' + url + '">',
      opts.image ? '<meta property="og:image" content="' + escapeHtml(opts.image) + '">' : '',
      '<meta name="twitter:card" content="' + (opts.image ? 'summary_large_image' : 'summary') + '">',
      opts.jsonLd
        ? '<script type="application/ld+json">' + JSON.stringify(opts.jsonLd).replace(/</g, '\\u003c') + '</script>'
        : '',
    ])
    .filter(Boolean)
    .join('');
  html = html.replace('</head>', extra + '</head>');
  if (opts.noscript) {
    html = html.replace(
      '<div id="root"></div>',
      '<div id="root"></div><noscript>' + opts.noscript + '</noscript>'
    );
  }
  return html;
}

function writePage(relParts, html) {
  const dir = path.join(BUILD, ...relParts.map(safeSegment));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
}

function xmlEscapeLoc(loc) {
  return String(loc).replace(/&/g, '&amp;');
}

function urlsetXml(locs) {
  const body = locs
    .map((loc) => '  <url>\n    <loc>' + xmlEscapeLoc(loc) + '</loc>\n  </url>')
    .join('\n');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    body +
    '\n</urlset>\n'
  );
}

function sitemapIndexXml(fileNames) {
  const body = fileNames
    .map((name) => '  <sitemap>\n    <loc>' + SITE + '/' + name + '</loc>\n  </sitemap>')
    .join('\n');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    body +
    '\n</sitemapindex>\n'
  );
}

function writeSitemaps(entries) {
  const locs = entries.map((entry) => pageUrl(entry.lang, entry.parts));
  const chunks = [];
  for (let i = 0; i < locs.length; i += SITEMAP_URL_LIMIT) {
    chunks.push(locs.slice(i, i + SITEMAP_URL_LIMIT));
  }
  const names = chunks.map((_, i) => 'sitemap-' + (i + 1) + '.xml');
  chunks.forEach((chunk, i) => {
    fs.writeFileSync(path.join(BUILD, names[i]), urlsetXml(chunk));
  });
  fs.writeFileSync(path.join(BUILD, 'sitemap.xml'), sitemapIndexXml(names));
  for (let n = chunks.length + 1; n <= chunks.length + 10; n += 1) {
    const stale = path.join(BUILD, 'sitemap-' + n + '.xml');
    if (!fs.existsSync(stale)) break;
    fs.unlinkSync(stale);
  }
  return { urls: locs.length, files: names };
}

function listEntryCount(rec, headersById) {
  if (!rec || typeof rec !== 'object') return 0;
  let plantCount = 0;
  let stateCount = 0;
  const list = rec.list;
  if (Array.isArray(list)) {
    list.forEach((value, idx) => {
      if (!value) return;
      const id = typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))
        ? Number(value)
        : idx;
      if (headersById[id]) plantCount += 1;
    });
  } else if (list && typeof list === 'object') {
    Object.keys(list).forEach((key) => {
      const value = list[key];
      if (!value) return;
      const id = Number(key);
      if (Number.isNaN(id) || !headersById[id]) return;
      plantCount += 1;
      if (typeof value === 'string' && value.trim()) {
        stateCount += 1;
      } else if (typeof value === 'object') {
        const labels = Object.keys(value).filter((k) => value[k]);
        stateCount += labels.length;
      }
    });
  }
  let genusCount = 0;
  if (rec.genera && typeof rec.genera === 'object') {
    Object.keys(rec.genera).forEach((genus) => {
      const value = rec.genera[genus];
      if (!value) return;
      if (typeof value === 'object') {
        genusCount += Object.keys(value).filter((k) => value[k]).length;
      } else {
        genusCount += 1;
      }
    });
  }
  return (stateCount || plantCount) + genusCount;
}

async function main() {
  const { taxonLabel } = await import('../src/taxonNames.mjs');
  const { spokenName } = await import('../src/spokenName.mjs');
  const templatePath = path.join(BUILD, 'index.html');
  if (!fs.existsSync(templatePath)) {
    throw new Error('build/index.html missing; run vite build first');
  }
  const template = stripSeo(fs.readFileSync(templatePath, 'utf8'));

  const langPacks = await Promise.all(
    INDEXED_LANGS.map((lang) =>
      Promise.all([
        getJson(DB + '/translations/' + lang + '.json').catch(() => ({})),
        getJson(DB + '/web/labels/' + lang + '.json').catch(() => null),
        getJson(DB + '/translations_taxonomy/' + lang + '.json').catch(() => null),
      ]).then(([translations, labels, taxonomy]) => ({
        lang,
        translations: translations && typeof translations === 'object' ? translations : {},
        labels,
        taxonomy,
      }))
    )
  );
  const [webCatalog, count, headers, listsByLang] = await Promise.all([
    getJson(DB + '/web/catalog.json').catch(() => null),
    getJson(DB + '/plants_to_update/count.json').catch(() => null),
    getJson(DB + '/plants_headers.json'),
    getJson(DB + '/lists_custom/by%20language.json').catch(() => null),
  ]);
  const catalogRows = namedRows(webCatalog);
  const headerRows = namedRows(headers);
  const plants = catalogCovers(catalogRows, count) ? catalogRows : headerRows;
  const headersById = {};
  plants.forEach((header) => {
    if (header.id != null) headersById[header.id] = header;
  });
  const packByLang = {};
  langPacks.forEach((pack) => {
    packByLang[pack.lang] = pack;
  });

  const { buildTaxonomyTree, renderTreeOutline } = await import('../src/taxonomyTree.mjs');
  const classification = buildTaxonomyTree(plants);
  function outlineFor(lang) {
    return renderTreeOutline(
      classification,
      (node) => {
        if (node.rank === 'family') return pageUrl(lang, ['family', node.name]);
        if (node.rank === 'genus') return pageUrl(lang, ['genus', node.name]);
        if (node.rank === 'species') return pageUrl(lang, ['plant', node.name]);
        return '';
      },
      escapeHtml
    );
  }

  const families = {};
  const genera = {};
  plants.forEach((header) => {
    const family = header.family || '';
    const genus = genusOf(header.name);
    if (family) families[family] = (families[family] || 0) + 1;
    if (genus) genera[genus] = (genera[genus] || 0) + 1;
  });

  const entries = [];

  function emit(lang, parts, opts) {
    const url = pageUrl(lang, parts);
    const html = inject(template, {
      ...opts,
      lang,
      parts,
      url,
    });
    if (!parts.length) {
      if (lang === 'en') fs.writeFileSync(templatePath, html);
      else writePage([lang], html);
    } else {
      writePage(lang === 'en' ? parts : [lang].concat(parts), html);
    }
    entries.push({ lang, parts });
  }

  INDEXED_LANGS.forEach((lang) => {
    const app = t(lang, 'app_name') || APP;
    const pack = packByLang[lang] || { translations: {}, labels: null, taxonomy: null };
    const homeDesc = t(lang, 'seo_home');
    emit(lang, [], {
      title: app,
      description: homeDesc,
      noscript: '<h1>' + escapeHtml(app) + '</h1><p>' + escapeHtml(homeDesc) + '</p>',
    });

    const staticPages = [
      ['families', t(lang, 'families'), t(lang, 'seo_families')],
      ['genera', t(lang, 'genera'), t(lang, 'seo_genera')],
      ['tree', t(lang, 'classification'), t(lang, 'seo_tree')],
      ['identify', t(lang, 'identify'), t(lang, 'seo_identify')],
      ['about', t(lang, 'about'), t(lang, 'seo_about')],
      ['privacy', t(lang, 'privacy'), t(lang, 'seo_privacy')],
    ];
    staticPages.forEach(([slug, heading, description]) => {
      const title = heading + ' — ' + app;
      let noscript = '<h1>' + escapeHtml(title) + '</h1><p>' + escapeHtml(description) + '</p>';
      if (slug === 'tree') noscript += outlineFor(lang);
      emit(lang, [slug], {
        title,
        description,
        noscript,
      });
    });

    plants.forEach((header) => {
      const name = header.name;
      const text = pack.translations[name] || {};
      const spoken = spokenName(text.label || labelFor(header, pack.labels), name);
      const titled = spoken ? spoken + ' (' + name + ')' : name;
      const title = titled + ' — ' + app;
      const description = stripText(text.description || title).slice(0, 240);
      const url = pageUrl(lang, ['plant', name]);
      const image = plateUrl(header);
      const family = header.family || '';
      emit(lang, ['plant', name], {
        title,
        description,
        image,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Taxon',
          name,
          alternateName: spoken || undefined,
          description,
          taxonRank: 'Species',
          inLanguage: lang,
          url,
          image: image || undefined,
          parentTaxon: family
            ? { '@type': 'Taxon', name: family, taxonRank: 'Family' }
            : undefined,
        },
        noscript:
          '<h1>' +
          escapeHtml(spoken || name) +
          '</h1>' +
          (spoken ? '<p><i>' + escapeHtml(name) + '</i></p>' : '') +
          '<p>' +
          escapeHtml(description) +
          '</p>',
      });
    });

    Object.keys(families)
      .sort()
      .forEach((family) => {
        const n = families[family];
        const common = displayName(taxonLabel(pack.taxonomy, family), '');
        const titled = common ? common + ' (' + family + ')' : family;
        const description = titled + '. ' + plantsCount(lang, n);
        const url = pageUrl(lang, ['family', family]);
        emit(lang, ['family', family], {
          title: titled + ' — ' + app,
          description,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'Taxon',
            name: family,
            alternateName: common || undefined,
            taxonRank: 'Family',
            inLanguage: lang,
            url,
          },
          noscript:
            '<h1>' +
            escapeHtml(common || family) +
            '</h1>' +
            (common ? '<p><i>' + escapeHtml(family) + '</i></p>' : '') +
            '<p>' +
            escapeHtml(description) +
            '</p>',
        });
      });

      Object.keys(genera)
      .sort()
      .forEach((genus) => {
        const n = genera[genus];
        const common = displayName(taxonLabel(pack.taxonomy, genus), '');
        const titled = common ? common + ' (' + genus + ')' : genus;
        const description = titled + '. ' + plantsCount(lang, n);
        const url = pageUrl(lang, ['genus', genus]);
        emit(lang, ['genus', genus], {
          title: titled + ' — ' + app,
          description,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'Taxon',
            name: genus,
            alternateName: common || undefined,
            taxonRank: 'Genus',
            inLanguage: lang,
            url,
          },
          noscript:
            '<h1>' +
            escapeHtml(common || genus) +
            '</h1>' +
            (common ? '<p><i>' + escapeHtml(genus) + '</i></p>' : '') +
            '<p>' +
            escapeHtml(description) +
            '</p>',
        });
      });

    const langLists = (listsByLang && listsByLang[lang] && typeof listsByLang[lang] === 'object')
      ? listsByLang[lang]
      : {};
    Object.keys(langLists)
      .sort()
      .forEach((listName) => {
        const rec = langLists[listName];
        const n = listEntryCount(rec, headersById);
        if (!n) return;
        const description = (listName + '. ' + t(lang, 'list_lede') + ' ' + plantsCount(lang, n)).trim();
        emit(lang, ['list', listName], {
          title: listName + ' — ' + app,
          description,
          hreflang: false,
          noscript:
            '<h1>' +
            escapeHtml(listName) +
            '</h1><p>' +
            escapeHtml(description) +
            '</p>',
        });
      });
  });

  fs.writeFileSync(path.join(BUILD, '404.html'), notFoundHtml(template));

  const sitemap = writeSitemaps(entries);
  console.log(
    'seo pages',
    plants.length,
    'plants',
    Object.keys(families).length,
    'families',
    Object.keys(genera).length,
    'genera',
    'langs',
    INDEXED_LANGS.join(','),
    'sitemap',
    sitemap.urls,
    'files',
    sitemap.files.join(',')
  );
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { inject, listEntryCount, notFoundHtml, plantsCount };
