import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { labelAt, loadLanguageList, taxonLabel } from '../api';
import { trackPlant } from '../analytics';
import Footer from '../components/Footer';
import PlateGrid from '../components/PlateGrid';
import {
  catalogHold,
  decodeRouteParam,
  genusMarksFromList,
  representativeOfGenus,
  headersForIds,
  plantIdsFromList,
  plantStatesFromList,
  plantYearsFromList,
  sourceLabel,
  withLang,
} from '../lib';

function withLabel(header, labels) {
  return { ...header, label: labelAt(labels, header.id) || '' };
}

export default function ListPage({ lang, t, headersById, labels, taxonomy, status }) {
  const params = useParams();
  const name = decodeRouteParam(params.name || '');
  const [listState, setListState] = useState({ status: 'loading', data: null });

  useEffect(() => {
    let live = true;
    setListState({ status: 'loading', data: null });
    loadLanguageList(lang, name)
      .then((data) => {
        if (!live) return;
        if (data && typeof data === 'object') {
          setListState({ status: 'ready', data });
        } else {
          setListState({ status: 'missing', data: null });
        }
      })
      .catch(() => {
        if (live) setListState({ status: 'error', data: null });
      });
    return () => {
      live = false;
    };
  }, [lang, name]);

  const raw = listState.data;

  const items = useMemo(() => {
    const ids = plantIdsFromList(raw && raw.list);
    const years = plantYearsFromList(raw && raw.list);
    const states = plantStatesFromList(raw && raw.list);
    const genusMarks = genusMarksFromList(raw && raw.genera);
    const rows = [];
    headersForIds(ids, headersById).forEach((header) => {
      const base = withLabel(header, labels);
      const labelsForPlant = states[header.id] || [];
      if (labelsForPlant.length) {
        labelsForPlant.forEach((state) => rows.push({ ...base, state }));
        return;
      }
      rows.push({ ...base, year: years[header.id] });
    });
    genusMarks.forEach((mark) => {
      const plate = representativeOfGenus(mark.genus, headersById) || {};
      rows.push({
        genus: mark.genus,
        name: mark.genus,
        family: plate.family || '',
        illustrationUrl: plate.illustrationUrl || '',
        url: plate.url || '',
        label: taxonLabel(taxonomy, mark.genus),
        state: mark.state,
        year: mark.year,
      });
    });
    const speciesHaveStates = Object.keys(states).some((id) => states[id] && states[id].length);
    const speciesHaveYears = Object.keys(years).length > 0;
    const byState = speciesHaveStates || (genusMarks.some((mark) => mark.state) && !speciesHaveYears);
    const byYear = !byState && (speciesHaveYears || genusMarks.some((mark) => mark.year));
    rows.sort((a, b) => {
      if (byState) {
        const c = (a.state || '\uffff').localeCompare(b.state || '\uffff', lang);
        if (c) return c;
      } else if (byYear) {
        const c = (b.year || 0) - (a.year || 0);
        if (c) return c;
      }
      return (a.label || a.name).localeCompare(b.label || b.name, lang);
    });
    return rows;
  }, [raw, headersById, labels, lang, taxonomy]);

  const loaded = listState.status === 'ready';
  const missing = listState.status === 'missing';
  const failed = listState.status === 'error';
  const hold = catalogHold(failed ? 'error' : status, t);

  useEffect(() => {
    if (missing) {
      document.title = `${t.page_not_found} — ${t.app_name}`;
      document.head.querySelectorAll('link[rel="canonical"], link[rel="alternate"][hreflang], meta[property="og:url"]')
        .forEach((node) => node.remove());
      let robots = document.head.querySelector('meta[name="robots"]');
      if (!robots) {
        robots = document.createElement('meta');
        robots.setAttribute('name', 'robots');
        document.head.appendChild(robots);
      }
      robots.setAttribute('content', 'noindex');
      let tag = document.querySelector('meta[name="description"]');
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute('name', 'description');
        document.head.appendChild(tag);
      }
      const desc = `${t.page_not_found} ${t.seo_home || t.app_name}`.trim();
      tag.setAttribute('content', desc.slice(0, 240));
      return;
    }
    document.title = name ? `${name} — ${t.app_name}` : t.app_name;
    if (hold || !loaded) return;
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', 'description');
      document.head.appendChild(tag);
    }
    const desc = name
      ? `${name}. ${t.list_lede} ${t.plants_count(items.length)}`
      : `${t.list_lede} ${t.plants_count(items.length)}`;
    tag.setAttribute('content', desc.slice(0, 240));
  }, [name, hold, loaded, missing, items.length, t]);

  if (missing) {
    return (
      <div className="page">
        <p className="center-msg">{t.page_not_found}</p>
        <Footer lang={lang} t={t} />
      </div>
    );
  }

  const sourceUrl = raw && typeof raw.sourceUrl === 'string' ? raw.sourceUrl.trim() : '';

  return (
    <div className="page">
      <div className="home-hero">
        <div>
          <div className="kicker">
            <Link to={withLang('/', lang)}>{t.plants}</Link>
            {' · '}
            {t.lists}
          </div>
          <h1 className="common">{name}</h1>
          {sourceUrl ? (
            <a
              className="list-source"
              href={sourceUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              {sourceLabel(sourceUrl)}
            </a>
          ) : null}
        </div>
        <p className="lede" style={{ margin: 0 }}>
          {hold ?? `${t.list_lede}${loaded ? ` ${t.plants_count(items.length)}` : ''}`}
        </p>
      </div>
      <div className={hold || !loaded ? 'pending-slot' : undefined}>
        {hold ? (
          <p className="center-msg">{hold}</p>
        ) : items.length ? (
          <PlateGrid
            items={items}
            lang={lang}
            taxonomy={taxonomy}
            genusWord={t.genus}
            onOpen={(item) => trackPlant(item.name, 'list')}
          />
        ) : loaded ? (
          <p className="center-msg">{t.empty_list}</p>
        ) : (
          <p className="center-msg">{t.loading}</p>
        )}
      </div>
      <Footer lang={lang} t={t} />
    </div>
  );
}
