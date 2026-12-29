import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  distributionRel,
  loadObservations,
  loadPlant,
  loadPlantText,
  loadSynonyms,
  photoUrl,
  plateFiles,
  taxonGloss,
  taxonLabel,
} from '../api';
import PlateImage from '../components/PlateImage';
import FlowerSchema from '../components/FlowerSchema';
import InflorescenceSchema from '../components/InflorescenceSchema';
import { matchedInflorescenceKeys } from '../inflorescenceMatch';
import Footer from '../components/Footer';
import Lightbox from '../components/Lightbox';
import RichPlantText from '../components/RichPlantText';
import StoreLinks from '../components/StoreLinks';
import {
  collectPlantSources,
  countByCountry,
  countryName,
  decodeRouteParam,
  familyPath,
  formatFlowering,
  formatHeight,
  formatObsWhen,
  fullApgRanks,
  genusOf,
  genusPath,
  treePath,
  mergeSynonyms,
  publicObservations,
  rankValue,
  spokenName,
  toxicityLabel,
  withLang,
  youtubeId,
} from '../lib';
import { isFernApg } from '../fernKind.mjs';

const AKA_PREVIEW = 4;

const SECTIONS = [
  ['inflorescence', 'inflorescence'],
  ['flower', 'flower'],
  ['fruit', 'fruit'],
  ['leaf', 'leaf'],
  ['stem', 'stem'],
  ['habitat', 'habitat'],
  ['toxicity', 'toxicity'],
];

export default function PlantPage({ lang, t, requestedName, taxonomy }) {
  const params = useParams();
  const name = decodeRouteParam(requestedName || params.name || '').replace(/_/g, ' ');
  const [plant, setPlant] = useState(null);
  const [text, setText] = useState(null);
  const [synonyms, setSynonyms] = useState([]);
  const [obs, setObs] = useState([]);
  const [error, setError] = useState('');
  const [light, setLight] = useState(null);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [inflorescenceOpen, setInflorescenceOpen] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let live = true;
    setPlant(null);
    setError('');
    setLight(null);
    setSchemaOpen(false);
    setInflorescenceOpen(false);
    setMapFailed(false);
    setMapReady(false);
    if (!name) {
      setError('missing');
      return undefined;
    }
    Promise.all([
      loadPlant(name),
      loadPlantText(lang, name),
      loadSynonyms(name).catch(() => null),
      loadObservations(name).catch(() => null),
    ])
      .then(([p, tx, syn, rawObs]) => {
        if (!live) return;
        if (!p || !p.name) {
          setError('missing');
          return;
        }
        setPlant(p);
        setText(tx);
        setSynonyms((syn && syn.ipni) || []);
        setObs(publicObservations(rawObs));
      })
      .catch(() => {
        if (live) setError('error');
      });
    return () => {
      live = false;
    };
  }, [name, lang]);

  useEffect(() => {
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', 'description');
      document.head.appendChild(tag);
    }
    if (!text || !plant) {
      tag.setAttribute('content', t.seo_home);
      return;
    }
    const spoken = spokenName(text.label, plant.name);
    const title = spoken
      ? `${spoken} (${plant.name}) — ${t.app_name}`
      : `${plant.name} — ${t.app_name}`;
    document.title = title;
    const desc = String(text.description || t.app_short).replace(/<\/?b>/g, '');
    tag.setAttribute('content', desc.slice(0, 240));
  }, [text, plant, t]);

  const ranks = useMemo(() => fullApgRanks(plant && plant.APGIV), [plant]);
  const fern = isFernApg(plant && plant.APGIV);
  const family = plant ? rankValue(plant.APGIV, 'Familia') : '';
  const order = plant ? rankValue(plant.APGIV, 'Ordo') : '';
  const genus = plant ? rankValue(plant.APGIV, 'Genus') || genusOf(plant.name) : '';
  const countries = useMemo(() => countByCountry(obs, lang), [obs, lang]);
  const allSyn = useMemo(() => mergeSynonyms(plant, synonyms, name), [plant, synonyms, name]);
  const shownSyn = allSyn.slice(0, 2);
  const synonymRest = allSyn.slice(2);
  const groupedSources = useMemo(() => collectPlantSources(plant, text), [plant, text]);

  if (error === 'missing' || error === 'error') {
    return (
      <div className="page">
        <p className="center-msg">{error === 'error' ? t.catalog_unavailable : t.not_found}</p>
        <Footer lang={lang} t={t} />
      </div>
    );
  }
  if (!plant || !text) {
    return <p className="center-msg">{t.loading}</p>;
  }

  const photos = plant.photoUrls || [];
  const photoItems = photos.map((rel, i) => ({
    src: photoUrl(rel),
    caption: t.photo_n(i + 1, photos.length),
  }));
  const obsItems = obs.slice(0, 8).map((row) => {
    const src = photoUrl(row.photoPaths[0]);
    const when = formatObsWhen(row, lang);
    const where = countryName(row.country, lang);
    const cap = [when, where].filter(Boolean).join(' · ');
    return { src, caption: cap, id: row.id };
  });
  const plateRel = plant.illustrationUrl || '';
  const platePaths = plateFiles(plateRel);
  const plate = plateRel ? photoUrl(platePaths.master) : '';
  const plateLegacy = plateRel ? photoUrl(platePaths.legacy) : '';
  const distRel = distributionRel(plant);
  const distSrc = distRel ? photoUrl(distRel) : '';
  const showMap = Boolean(distSrc) && !mapFailed && mapReady;
  const probeMap = Boolean(distSrc) && !mapFailed;
  const sourceList = groupedSources.name.concat(groupedSources.text, groupedSources.images);
  const video = (plant.videoUrls || []).map(youtubeId).filter(Boolean)[0];
  const spoken = spokenName(text.label, plant.name);

  return (
    <div className="page">
      <div className="crumb">
        <Link to={withLang('/', lang)}>{t.plants}</Link>
        {order ? (
          <>
            <span className="sep" aria-hidden="true">·</span>
            <CrumbRank taxonomy={taxonomy} latin={order} />
          </>
        ) : null}
        {family ? (
          <>
            <span className="sep" aria-hidden="true">·</span>
            <CrumbRank taxonomy={taxonomy} latin={family} to={familyPath(family, lang)} />
          </>
        ) : null}
        {genus ? (
          <>
            <span className="sep" aria-hidden="true">·</span>
            <CrumbRank taxonomy={taxonomy} latin={genus} to={genusPath(genus, lang)} />
          </>
        ) : null}
        <span className="sep" aria-hidden="true">·</span>
        <span className="here latin">{plant.name}</span>
      </div>

      <section className="spread">
        <div className="plate">
          {plate ? (
            <button
              type="button"
              onClick={() =>
                setLight({ items: [{ src: plate, fallbackSrc: plateLegacy, caption: t.illustration }], index: 0 })
              }
            >
              <PlateImage
                rel={plateRel}
                preferred="master"
                alt={t.plate_alt(plant.name)}
                eager
              />
            </button>
          ) : null}
          <div className="cap">{t.illustration}</div>
        </div>
        <div className="copy">
          <div className="kicker">
            {family}
            {family && order ? ' · ' : ''}
            {order}
            {family || order ? ' · ' : ''}
            <Link to={treePath(plant.name, lang)}>{t.tree_show}</Link>
          </div>
          {spoken ? (
            <>
              <h1 className="common">{spoken}</h1>
              <div className="binomen latin">
                {plant.name} <span className="author">{plant.author || ''}</span>
              </div>
            </>
          ) : (
            <h1 className="common latin">
              {plant.name}
              {plant.author ? <> <span className="author">{plant.author}</span></> : null}
            </h1>
          )}
          <AkaNames t={t} names={text.names} />
          <div className="facts">
            <div className="fact">
              <div className="k">{t.height}</div>
              <div className="v ltr">{formatHeight(plant.heightFrom, plant.heightTo, lang) || '—'}</div>
            </div>
            <div className="fact">
              <div className="k">{fern ? t.spore_months : t.flowering}</div>
              <div className="v">{formatFlowering(plant.floweringFrom, plant.floweringTo, lang) || '—'}</div>
            </div>
            <div className="fact">
              <div className="k">{t.toxicity}</div>
              <div className="v">{toxicityLabel(plant.toxicityClass, t)}</div>
            </div>
          </div>
          {text.description ? (
            <p className="lede">
              <RichPlantText value={text.description} />
            </p>
          ) : null}
          {text.trivia ? (
            <aside className="note">
              <div className="k">{t.notes}</div>
              <p>
                <RichPlantText value={text.trivia} />
              </p>
            </aside>
          ) : null}
          {SECTIONS.map(([key, copyKey]) =>
            text[key] ? (
              <div className="sec" key={key}>
                {key === 'flower' && !fern ? (
                  <button
                    type="button"
                    className="k sec-term"
                    onClick={() => setSchemaOpen(true)}
                    aria-haspopup="dialog"
                    aria-expanded={schemaOpen}
                    title={t.flower_schema_open}
                  >
                    {t[copyKey]}
                  </button>
                ) : key === 'inflorescence' && !fern ? (
                  <button
                    type="button"
                    className="k sec-term"
                    onClick={() => setInflorescenceOpen(true)}
                    aria-haspopup="dialog"
                    aria-expanded={inflorescenceOpen}
                    title={t.inflorescence_schema_open}
                  >
                    {t[copyKey]}
                  </button>
                ) : (
                  <div className="k">{fern && key === 'flower' ? t.sori : fern && key === 'inflorescence' ? t.fertile_frond : fern && key === 'fruit' ? t.spores : t[copyKey]}</div>
                )}
                <p>
                  <RichPlantText value={text[key]} />
                </p>
              </div>
            ) : null
          )}
          {text.herbalism ? (
            <aside className="note uses">
              <div className="k">{t.herbalism}</div>
              <p className="disclaimer">{t.herbalism_disclaimer}</p>
              <p>
                <RichPlantText value={text.herbalism} />
              </p>
            </aside>
          ) : null}
        </div>
      </section>

      {photos.length ? (
        <section className="band">
          <div className="band-h">
            <h2>{t.in_the_field}</h2>
            <p>{t.in_the_field_lede}</p>
          </div>
          <div className="photos">
            {photoItems.map((item, i) => (
              <figure key={photos[i]}>
                <button type="button" onClick={() => setLight({ items: photoItems, index: i })}>
                  <img src={item.src} alt="" loading="lazy" />
                </button>
                <figcaption className="dark-cap">{item.caption}</figcaption>
              </figure>
            ))}
          </div>
          {video ? (
            <div className="video">
              <div className="kicker" style={{ margin: '18px 0 8px' }}>{t.video}</div>
              <iframe
                title={plant.name}
                src={`https://www.youtube.com/embed/${video}`}
                allow="accelerometer; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="band">
        <div className={showMap ? 'tax-grid' : 'tax-grid no-map'}>
          <div className="tax-col">
            <div className="band-h">
              <h2>{t.classification}</h2>
              <p>{t.classification_lede}</p>
            </div>
            <div className="ranks">
              {order ? (
                <div className="rank">
                  <div className="rk">{t.taxonRank('Ordo')}</div>
                  <div>
                    {order}
                    <TaxonGloss taxonomy={taxonomy} latin={order} />
                  </div>
                </div>
              ) : null}
              {family ? (
                <div className="rank">
                  <div className="rk">{t.taxonRank('Familia')}</div>
                  <div>
                    <Link to={familyPath(family, lang)}>{family}</Link>
                    <TaxonGloss taxonomy={taxonomy} latin={family} />
                  </div>
                </div>
              ) : null}
              {genus ? (
                <div className="rank">
                  <div className="rk">{t.taxonRank('Genus')}</div>
                  <div>
                    <Link className="latin" to={genusPath(genus, lang)}>
                      {genus}
                    </Link>
                    <TaxonGloss taxonomy={taxonomy} latin={genus} />
                  </div>
                </div>
              ) : null}
              <div className="rank">
                <div className="rk">{t.taxonRank('Species')}</div>
                <div className="latin">
                  {plant.name} <span className="author">{plant.author || ''}</span>
                </div>
              </div>
              {shownSyn.length ? (
                <div className="rank">
                  <div className="rk">{allSyn.length === 1 ? t.synonym : t.synonyms}</div>
                  <div>
                    <div className="syn-flow">
                      {shownSyn.map((s, i) => (
                        <span key={synonymKey(s, i)}>
                          {i ? ', ' : null}
                          <SynonymName syn={s} />
                        </span>
                      ))}
                    </div>
                    {synonymRest.length ? (
                      <details className="more-names">
                        <summary>{t.more_names(synonymRest.length)}</summary>
                        <div className="syn-flow">
                          {synonymRest.map((s, i) => (
                            <span key={synonymKey(s, i)}>
                              {i ? ', ' : null}
                              <SynonymName syn={s} />
                            </span>
                          ))}
                        </div>
                      </details>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
            {ranks.length ? (
              <details className="details tax-ranks-full">
                <summary>{t.show_ranks}</summary>
                {ranks.map((r) => (
                  <div className="rank-full" key={r.key}>
                    <div className="rk">{t.taxonRank(r.label)}</div>
                    <div>
                      <FullRankValue
                        rank={r}
                        family={family}
                        genus={genus}
                        lang={lang}
                        taxonomy={taxonomy}
                      />
                    </div>
                  </div>
                ))}
                <div className="rank-full">
                  <div className="rk">{t.taxonRank('Species')}</div>
                  <div className="latin">
                    {plant.name} <span className="author">{plant.author || ''}</span>
                  </div>
                </div>
              </details>
            ) : null}
          </div>
          {probeMap ? (
            <div
              className={showMap ? 'dist-col' : 'dist-col dist-col-probe'}
              aria-hidden={showMap ? undefined : true}
            >
              {showMap ? (
                <div className="band-h">
                  <h2>{t.distribution}</h2>
                  <ul className="dist-legend">
                    <li>
                      <i className="swatch native" aria-hidden="true" />
                      {t.distribution_native}
                    </li>
                    <li>
                      <i className="swatch introduced" aria-hidden="true" />
                      {t.distribution_introduced}
                    </li>
                  </ul>
                </div>
              ) : null}
              <figure className="dist-map">
                <button
                  type="button"
                  tabIndex={showMap ? undefined : -1}
                  onClick={() => setLight({ items: [{ src: distSrc, caption: t.distribution }], index: 0 })}
                >
                  <img
                    src={distSrc}
                    alt={t.distribution_alt(plant.name)}
                    onLoad={() => setMapReady(true)}
                    onError={() => {
                      setMapReady(false);
                      setMapFailed(true);
                    }}
                  />
                </button>
              </figure>
            </div>
          ) : null}
        </div>
      </section>

      <section className="band">
        <div className="band-h">
          <h2>{t.seen_wild}</h2>
          <p>{t.seen_lede}</p>
        </div>
        <div className="seen">
          <div>
            {obsItems.length ? (
              <div className="obs">
                {obsItems.map((item, i) => (
                  <figure key={item.id}>
                    <button type="button" onClick={() => setLight({ items: obsItems, index: i })}>
                      <img src={item.src} alt="" loading="lazy" />
                    </button>
                    {item.caption ? <figcaption>{item.caption}</figcaption> : null}
                  </figure>
                ))}
              </div>
            ) : (
              <p className="muted">{t.no_sightings}</p>
            )}
          </div>
          <aside className="aside">
            <h3>{t.public_records(obs.length)}</h3>
            {countries.length ? (
              <ul className="places">
                {countries.map((c) => (
                  <li key={c.name}>
                    {c.name} <span>{c.count}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p>{t.record_in_app}</p>
            <StoreLinks t={t} />
          </aside>
        </div>
      </section>

      {sourceList.length ? (
        <section className="band">
          <div className="band-h">
            <h2>{t.sources}</h2>
            <p>{t.sources_lede}</p>
          </div>
          <div className="bib">
            <SourceColumn title={t.sources_name} items={groupedSources.name} t={t} />
            <SourceColumn title={t.sources_text} items={groupedSources.text} t={t} />
            <SourceColumn title={t.sources_images} items={groupedSources.images} t={t} />
          </div>
        </section>
      ) : null}

      <Footer
        lang={lang}
        t={t}
        extra={
          sourceList.length
            ? `${t.sources}: ${[...new Set(sourceList.map((s) => s.name))].slice(0, 3).join(' · ')}`
            : t.app_name
        }
      />
      <FlowerSchema t={t} open={schemaOpen} onClose={() => setSchemaOpen(false)} />
      <InflorescenceSchema
        t={t}
        open={inflorescenceOpen}
        onClose={() => setInflorescenceOpen(false)}
        matchedKeys={matchedInflorescenceKeys(plant, text && text.inflorescence, t)}
      />
      <Lightbox
        items={light && light.items}
        index={light ? light.index : 0}
        onIndexChange={(next) => setLight((cur) => (cur ? { ...cur, index: next } : cur))}
        onClose={() => setLight(null)}
        prevLabel={t.lightbox_prev}
        nextLabel={t.lightbox_next}
        closeLabel={t.close}
      />
    </div>
  );
}

function AkaNames({ t, names }) {
  if (!names || !names.length) return null;
  const shown = names.slice(0, AKA_PREVIEW);
  const rest = names.slice(AKA_PREVIEW);
  return (
    <div className="aka">
      <div>
        {t.also_called} {shown.join(', ')}
      </div>
      {rest.length ? (
        <details className="more-names">
          <summary>{t.more_names(rest.length)}</summary>
          <div className="aka-rest">{rest.join(', ')}</div>
        </details>
      ) : null}
    </div>
  );
}

function CrumbRank({ taxonomy, latin, to }) {
  const spoken = taxonLabel(taxonomy, latin);
  const text = spoken || latin;
  if (!text) return null;
  const className = spoken ? undefined : 'ltr';
  if (to) return <Link className={className} to={to}>{text}</Link>;
  return <span className={className}>{text}</span>;
}

function synonymKey(syn, index) {
  return [syn.href, syn.name, syn.suffix, index].filter((part) => part != null && part !== '').join('|');
}

function SynonymName({ syn }) {
  const latin = [syn.name, syn.suffix].filter(Boolean).join(' ');
  return (
    <span className="ltr">
      <span className="latin">{latin}</span>
      {syn.author ? ` ${syn.author}` : ''}
    </span>
  );
}

function TaxonGloss({ taxonomy, latin }) {
  const gloss = taxonGloss(taxonomy, latin);
  if (!gloss) return null;
  return <span className="taxon-gloss">{` · ${gloss}`}</span>;
}

function FullRankValue({ rank, family, genus, lang, taxonomy }) {
  let value = rank.value;
  if (rank.label === 'Familia' && rank.value === family) {
    value = <Link to={familyPath(family, lang)}>{rank.value}</Link>;
  } else if (rank.label === 'Genus' && rank.value === genus) {
    value = (
      <Link className="latin" to={genusPath(genus, lang)}>
        {rank.value}
      </Link>
    );
  } else if (rank.label === 'Genus') {
    value = <span className="latin">{rank.value}</span>;
  }
  return (
    <>
      {value}
      <TaxonGloss taxonomy={taxonomy} latin={rank.value} />
    </>
  );
}

function SourceColumn({ title, items, t }) {
  if (!items || !items.length) return null;
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item.key || item.href}>
            <a href={item.href} target="_blank" rel="noopener noreferrer">
              {item.name}
            </a>
            {item.detail ? <span className="sub">{item.detail}</span> : null}
            {!item.detail && item.kind === 'photographs' ? (
              <span className="sub">{t.sources_photographs}</span>
            ) : null}
            {!item.detail && item.kind === 'plate' ? <span className="sub">{t.sources_plate}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
