import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  familyIconUrl,
  idsFromSearchIndex,
  labelAt,
  loadLanguageLists,
  loadNewPlantLists,
  loadSearchIndex,
  normalizeSearch,
  taxonLabel,
  taxonNames,
} from '../api';
import { trackPlant, trackSearch } from '../analytics';
import Footer from '../components/Footer';
import { ListCell, PlateCell } from '../components/PlateGrid';
import GuidePair from '../components/GuidePair';
import TaxonTile from '../components/TaxonTile';
import {
  catalogHold,
  countByFamily,
  countByGenus,
  customListsFromRaw,
  displayName,
  familyPath,
  formatAddedDate,
  genusOf,
  genusPath,
  groupByAddedDate,
  plantPath,
  recentAddsFromLists,
  spokenName,
  withLang,
} from '../lib';

function taxonMatches(taxonomy, latin, needle) {
  return taxonMatchScore(taxonomy, latin, needle) < 99;
}

function taxonMatchScore(taxonomy, latin, needle) {
  if (!latin || !needle) return 99;
  const nLatin = normalizeSearch(latin);
  const names = taxonNames(taxonomy, latin).map((name) => normalizeSearch(name));
  if (nLatin === needle || names.includes(needle)) return 0;
  if (nLatin.startsWith(needle) || names.some((name) => name.startsWith(needle))) return 1;
  if (nLatin.includes(needle) || names.some((name) => name.includes(needle))) return 2;
  return 99;
}

export default function HomePage({ lang, t, headers, headersById, labels, taxonomy, status }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState([]);
  const [hitQuery, setHitQuery] = useState('');
  const [newLists, setNewLists] = useState(null);
  const [languageLists, setLanguageLists] = useState({ lang: null, data: null });

  const families = useMemo(
    () => countByFamily(headers).sort((a, b) => b.count - a.count),
    [headers]
  );
  const genera = useMemo(
    () => countByGenus(headers).sort((a, b) => b.count - a.count),
    [headers]
  );

  useEffect(() => {
    let live = true;
    loadNewPlantLists()
      .then((data) => {
        if (live) setNewLists(data && typeof data === 'object' ? data : {});
      })
      .catch(() => {
        if (live) setNewLists({});
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    loadLanguageLists(lang)
      .then((data) => {
        if (live) setLanguageLists({ lang, data: data && typeof data === 'object' ? data : {} });
      })
      .catch(() => {
        if (live) setLanguageLists({ lang, data: {} });
      });
    return () => {
      live = false;
    };
  }, [lang]);

  const activeLanguageLists = languageLists.lang === lang ? languageLists.data : null;

  const recentGroups = useMemo(() => {
    if (status !== 'ready') return [];
    const rows = recentAddsFromLists(newLists, headersById).map((h) => ({
      ...h,
      label: labelAt(labels, h.id) || '',
    }));
    return groupByAddedDate(rows);
  }, [status, newLists, headersById, labels]);

  const customLists = useMemo(
    () => (status === 'ready' ? customListsFromRaw(activeLanguageLists, headersById, lang) : []),
    [status, activeLanguageLists, headersById, lang]
  );

  useEffect(() => {
    document.title = t.app_name;
  }, [t]);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setHits([]);
      setHitQuery('');
      return undefined;
    }
    if (status !== 'ready') return undefined;
    let live = true;
    const needle = normalizeSearch(query);
    const local = headers
      .filter(
        (h) =>
          normalizeSearch(h.name).includes(needle) ||
          taxonMatches(taxonomy, h.family, needle) ||
          taxonMatches(taxonomy, genusOf(h.name), needle)
      )
      .slice(0, 12);

    const taxonHits = [];
    families.forEach((f) => {
      const score = taxonMatchScore(taxonomy, f.name, needle);
      if (score === 99) return;
      taxonHits.push({
        kind: 'family',
        name: f.name,
        label: taxonLabel(taxonomy, f.name),
        count: f.count,
        score,
      });
    });
    genera.forEach((g) => {
      const score = taxonMatchScore(taxonomy, g.name, needle);
      if (score === 99) return;
      taxonHits.push({
        kind: 'genus',
        name: g.name,
        label: taxonLabel(taxonomy, g.name),
        count: g.count,
        score,
      });
    });
    taxonHits.sort((a, b) => a.score - b.score || b.count - a.count);

    const timer = setTimeout(() => {
      Promise.all([loadSearchIndex(lang).catch(() => null), loadSearchIndex('la').catch(() => null)])
        .then(([named, latin]) => {
          if (!live) return;
          const fromIndex = [];
          const seenIds = new Set();
          idsFromSearchIndex(named, query)
            .concat(idsFromSearchIndex(latin, query))
            .forEach((id) => {
              if (seenIds.has(id)) return;
              seenIds.add(id);
              const h = headersById && headersById[id];
              if (h && h.name) fromIndex.push(h);
            });
          const merged = [];
          const seen = new Set();
          fromIndex.concat(local).forEach((h) => {
            if (!h || seen.has(h.name)) return;
            seen.add(h.name);
            merged.push(h);
          });
          if (live) {
            const plants = merged.slice(0, 12).map((h) => ({
              ...h,
              kind: 'plant',
              label: labelAt(labels, h.id) || '',
            }));
            setHits(taxonHits.slice(0, 6).concat(plants).slice(0, 12));
            setHitQuery(query);
          }
        });
    }, 220);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, status, lang, headers, headersById, labels, taxonomy, families, genera]);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      trackSearch('');
      return undefined;
    }
    if (query !== hitQuery) return undefined;
    const timer = setTimeout(() => trackSearch(query, hits.length), 1000);
    return () => clearTimeout(timer);
  }, [q, hitQuery, hits]);

  const flushSearch = () => {
    const query = q.trim();
    if (query.length >= 2 && query === hitQuery) trackSearch(query, hits.length);
  };

  const hold = catalogHold(status, t);
  // Recent rows and lists arrive on their own requests. Painting the cards
  // before those rows exist lets the rows insert above them. Once loaded,
  // switching languages keeps the page mounted while the new language's lists load.
  const homeReady = status === 'ready' && newLists != null && languageLists.data != null;

  return (
    <div className="page">
      <div className="plants-bar">
        <div className="search">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.search_placeholder}
            aria-label={t.search_placeholder}
          />
        </div>
        <div className="plants-count">{homeReady ? t.plants_count(headers.length) : (hold || t.loading)}</div>
      </div>
      {status === 'ready' && q.trim().length >= 2 ? (
        <div className="results" onClick={flushSearch}>
          {hits.length ? (
            hits.map((h) => {
              if (h.kind === 'family' || h.kind === 'genus') {
                const common = h.label ? displayName(h.label) : '';
                return (
                  <Link
                    key={`${h.kind}:${h.name}`}
                    className="result"
                    to={h.kind === 'family' ? familyPath(h.name, lang) : genusPath(h.name, lang)}
                  >
                    <span>
                      <b className={!common && h.kind === 'genus' ? 'latin' : undefined}>
                        {common || h.name}
                      </b>
                      {common ? <span className="latin"> {h.name}</span> : null}
                    </span>
                    <span className="muted">{h.kind === 'family' ? t.family : t.genus}</span>
                  </Link>
                );
              }
              const familyCommon = taxonLabel(taxonomy, h.family);
              const spoken = spokenName(h.label, h.name);
              return (
                <Link
                  key={h.name}
                  className="result"
                  to={plantPath(h.name, lang)}
                  onClick={() => trackPlant(h.name, 'search')}
                >
                  <span>
                    <b className={spoken ? undefined : 'latin'}>{spoken || h.name}</b>
                    {spoken ? <span className="latin"> {h.name}</span> : null}
                  </span>
                  <span className="muted">{familyCommon ? displayName(familyCommon) : h.family}</span>
                </Link>
              );
            })
          ) : q.trim() === hitQuery ? (
            <p className="muted">{t.search_empty}</p>
          ) : null}
        </div>
      ) : null}

      {homeReady ? (
        <>
          {recentGroups.length ? (
            <section className="band">
              <div className="band-h">
                <h2>{t.recently_added}</h2>
              </div>
              <div
                className="recent-line"
                style={{
                  '--recent-n': String(recentGroups.reduce((n, group) => n + group.items.length, 0)),
                }}
              >
                {recentGroups.map((group) => (
                  <h3
                    key={group.date}
                    className="recent-date"
                    style={{ gridColumn: `span ${group.items.length}` }}
                  >
                    {formatAddedDate(group.date, lang, t)}
                  </h3>
                ))}
                {recentGroups.flatMap((group) =>
                  group.items.map((item) => (
                    <PlateCell key={item.name} item={item} lang={lang} taxonomy={taxonomy} />
                  ))
                )}
              </div>
            </section>
          ) : null}

          {customLists.length ? (
            <section className="band">
              <div className="band-h">
                <h2>{t.lists}</h2>
              </div>
              <div className="list-line" style={{ '--list-n': String(customLists.length) }}>
                {customLists.map((list) => (
                  <ListCell key={list.name} list={list} lang={lang} t={t} />
                ))}
              </div>
            </section>
          ) : null}

          <section className="band">
            <div className="band-h">
              <h2>{t.browse}</h2>
            </div>
            <div className="browse-block">
              <div className="band-h">
                <h3 className="kicker">{t.by_family}</h3>
                <Link to={withLang('/families', lang)}>{t.see_all}</Link>
              </div>
              <div className="tiles">
                {families.slice(0, 12).map((f) => (
                  <TaxonTile
                    key={f.name}
                    to={familyPath(f.name, lang)}
                    name={f.name}
                    label={taxonLabel(taxonomy, f.name)}
                    count={f.count}
                    t={t}
                    iconSrc={familyIconUrl(f.name)}
                  />
                ))}
              </div>
            </div>
            <div className="browse-block">
              <div className="band-h">
                <h3 className="kicker">{t.by_genus}</h3>
                <Link to={withLang('/genera', lang)}>{t.see_all_genera}</Link>
              </div>
              <div className="tiles">
                {genera.slice(0, 12).map((g) => (
                  <TaxonTile
                    key={g.name}
                    to={genusPath(g.name, lang)}
                    name={g.name}
                    label={taxonLabel(taxonomy, g.name)}
                    count={g.count}
                    t={t}
                    italicLatin
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="band identify-band">
            <GuidePair lang={lang} t={t} place="home" />
          </section>
        </>
      ) : status === 'error' ? (
        <>
          <p className="center-msg">{hold}</p>
          <section className="band identify-band">
            <GuidePair lang={lang} t={t} place="home" />
          </section>
        </>
      ) : (
        <div className="pending-slot">
          <p className="center-msg">{t.loading}</p>
        </div>
      )}

      <Footer lang={lang} t={t} extra={homeReady ? t.plants_count(headers.length) : undefined} />
    </div>
  );
}
