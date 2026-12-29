import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { labelAt, taxonVernaculars } from '../api';
import Footer from '../components/Footer';
import PlateGrid from '../components/PlateGrid';
import { catalogHold, decodeRouteParam, displayName, genusOf, treePath, withLang } from '../lib';

function withLabel(header, labels) {
  return { ...header, label: labelAt(labels, header.id) || '' };
}

export default function FamilyPage({ lang, t, headers, labels, taxonomy, mode, status }) {
  const params = useParams();
  const key = decodeRouteParam(mode === 'genus' ? params.genus : params.family);
  const names = taxonVernaculars(taxonomy, key);
  const label = names[0] || '';
  const also = names.slice(1);

  const hold = catalogHold(status, t);
  const raw = useMemo(() => {
    const list = headers || [];
    if (mode === 'genus') {
      return list.filter((h) => genusOf(h.name) === key);
    }
    return list.filter((h) => h.family === key);
  }, [headers, key, mode]);

  const items = useMemo(
    () =>
      raw
        .map((h) => withLabel(h, labels))
        .sort((a, b) => (a.label || a.name).localeCompare(b.label || b.name, lang)),
    [raw, labels, lang]
  );

  useEffect(() => {
    const title = label ? `${displayName(label)} (${key})` : key;
    document.title = `${title} — ${t.app_name}`;
    if (hold) return;
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', 'description');
      document.head.appendChild(tag);
    }
    tag.setAttribute('content', `${title}. ${t.plants_count(raw.length)}`);
  }, [key, label, hold, raw.length, t]);

  return (
    <div className="page">
      <div className="home-hero">
        <div>
          <div className="kicker">
            <Link to={withLang(mode === 'genus' ? '/genera' : '/families', lang)}>{t.flowering_plants}</Link>
            {' · '}
            {mode === 'genus' ? t.genus : t.family}
            {' · '}
            <Link to={treePath(key, lang)}>{t.tree_show}</Link>
          </div>
          <h1 className={!label && mode === 'genus' ? 'common latin' : 'common'}>
            {displayName(label, key)}
          </h1>
          {label ? <div className="binomen latin">{key}</div> : null}
          {also.length ? (
            <div className="aka">
              {t.also_called} {also.join(', ')}
            </div>
          ) : null}
        </div>
        <p className="lede" style={{ margin: 0 }}>
          {hold ?? `${mode === 'genus' ? t.genus_lede : t.family_lede} ${t.plants_count(raw.length)}`}
        </p>
      </div>
      <div className={hold ? 'pending-slot' : undefined}>
        {hold ? (
          <p className="center-msg">{hold}</p>
        ) : raw.length ? (
          <PlateGrid items={items} lang={lang} genusLabel={mode === 'family'} taxonomy={taxonomy} />
        ) : (
          <p className="center-msg">{t.empty_taxon}</p>
        )}
      </div>
      <Footer lang={lang} t={t} />
    </div>
  );
}
