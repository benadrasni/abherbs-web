import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { trackSearch, trackTreeSelect } from '../analytics';
import { labelAt, taxonLabel, taxonVernaculars } from '../api';
import PlateImage from '../components/PlateImage';
import { catalogHold, familyPath, genusPath, headerPlateRel, plantPath, spokenName, treePath } from '../lib';
import {
  ancestorChain,
  buildTaxonomyTree,
  findTreeNode,
  matchTreeNodes,
  treeCounts,
} from '../taxonomyTree.mjs';
import {
  edgePath,
  fitCamera,
  fitScaleX,
  frameCamera,
  highlightPath,
  labelInView,
  labelShown,
  layoutTree,
  visibleLabels,
  zoomCamera,
} from '../treeLayout.mjs';

const RANK_CLASS = {
  kingdom: 'clade',
  clade: 'clade',
  order: 'order',
  family: 'family',
  genus: 'genus',
  species: 'species',
};

const TREE_STATE_KEY = 'wtf-tree-view';

function readTreeState() {
  try {
    const raw = sessionStorage.getItem(TREE_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !parsed.cam ||
      !Number.isFinite(parsed.cam.x) ||
      !Number.isFinite(parsed.cam.y) ||
      !(parsed.cam.k > 0)
    ) {
      return null;
    }
    return parsed;
  } catch (err) {
    return null;
  }
}

function writeTreeState(state) {
  if (!state) return;
  try {
    sessionStorage.setItem(TREE_STATE_KEY, JSON.stringify(state));
  } catch (err) {
    /* private mode or quota errors can be ignored */
  }
}

function hashName(hash) {
  const raw = String(hash || '').replace(/^#/, '');
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).trim();
  } catch (err) {
    return raw.trim();
  }
}

export default function TreePage({ lang, t, headers, labels: plantLabels, taxonomy, status }) {
  const location = useLocation();
  const navigate = useNavigate();
  const hold = catalogHold(status, t);
  const layout = useMemo(() => (headers ? layoutTree(buildTaxonomyTree(headers)) : null), [headers]);
  const counts = useMemo(() => (layout ? treeCounts(layout.root) : null), [layout]);
  const lines = useMemo(() => (layout ? edgePath(layout.root) : ''), [layout]);
  const canvasRef = useRef(null);
  const viewRef = useRef({ w: 0, h: 0 });
  const modeRef = useRef('fit');
  const initializedRef = useRef(false);
  const lastFocusRef = useRef(null);
  const dragRef = useRef(null);
  const pinchRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const hoverBoxRef = useRef(null);
  const [view, setView] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState({ x: 28, y: 28, k: 0.05 });
  const [framed, setFramed] = useState(null);
  const [hover, setHover] = useState(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeHit, setActiveHit] = useState(0);
  const camRef = useRef(cam);
  camRef.current = cam;
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const latestStateRef = useRef(null);

  const focus = hashName(location.hash);

  useLayoutEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;
    const read = () => {
      const rect = el.getBoundingClientRect();
      const next = { w: Math.round(rect.width), h: Math.round(rect.height) };
      viewRef.current = next;
      setView((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!layout || view.w < 20 || view.h < 20) return;
    if (!initializedRef.current) {
      initializedRef.current = true;
      lastFocusRef.current = focus;
      const saved = readTreeState();
      if (saved && saved.mode === 'free' && (!focus || saved.focus === focus)) {
        const savedNode = saved.framedId ? layout.nodes.find((n) => n.id === saved.framedId) : null;
        modeRef.current = 'free';
        setFramed(savedNode || layout.root);
        setCam(saved.cam);
        return;
      }
      const node = focus ? findTreeNode(layout.root, focus) : null;
      if (node && node !== layout.root) {
        modeRef.current = 'free';
        setFramed(node);
        setCam(frameCamera(node, view.w, view.h, layout));
      } else {
        modeRef.current = 'fit';
        setFramed(layout.root);
        setCam(fitCamera(layout, view.w, view.h));
      }
      return;
    }

    if (focus !== lastFocusRef.current) {
      lastFocusRef.current = focus;
      const node = focus ? findTreeNode(layout.root, focus) : null;
      if (node && node !== layout.root) {
        modeRef.current = 'free';
        setFramed(node);
        setCam(frameCamera(node, view.w, view.h, layout));
      } else {
        modeRef.current = 'fit';
        setFramed(layout.root);
        setCam(fitCamera(layout, view.w, view.h));
      }
      return;
    }

    if (modeRef.current === 'fit') {
      setFramed(layout.root);
      setCam(fitCamera(layout, view.w, view.h));
    }
  }, [layout, view.w, view.h, focus]);

  useEffect(() => {
    if (!initializedRef.current || !layout) return undefined;
    const snapshot = {
      cam,
      mode: modeRef.current,
      framedId: framed ? framed.id : '',
      focus,
    };
    latestStateRef.current = snapshot;
    const timer = window.setTimeout(() => writeTreeState(snapshot), 150);
    return () => window.clearTimeout(timer);
  }, [cam, framed, focus, layout]);

  useEffect(() => () => {
    if (latestStateRef.current) writeTreeState(latestStateRef.current);
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;
    const onWheel = (event) => {
      event.preventDefault();
      modeRef.current = 'free';
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-event.deltaY * 0.0014);
      const minKx = fitScaleX(layoutRef.current, rect.width);
      setCam((current) =>
        zoomCamera(current, event.clientX - rect.left, event.clientY - rect.top, current.k * factor, minKx)
      );
    };
    const onTouchMove = (event) => {
      const pinch = pinchRef.current;
      if (!pinch || event.touches.length !== 2) return;
      event.preventDefault();
      const [a, b] = event.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
      const rect = el.getBoundingClientRect();
      const minKx = fitScaleX(layoutRef.current, rect.width);
      modeRef.current = 'free';
      setCam(
        zoomCamera(
          pinch.cam,
          (a.clientX + b.clientX) / 2 - rect.left,
          (a.clientY + b.clientY) / 2 - rect.top,
          pinch.cam.k * (dist / pinch.dist),
          minKx
        )
      );
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  useEffect(() => {
    document.title = `${t.classification} — ${t.app_name}`;
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', 'description');
      document.head.appendChild(tag);
    }
    if (t.seo_tree) tag.setAttribute('content', t.seo_tree);
  }, [t]);

  const labels = useMemo(
    () => (layout ? visibleLabels(layout.nodes, cam, view.w, view.h) : []),
    [layout, cam, view.w, view.h]
  );
  const hot = hover || (framed && framed !== layout?.root ? framed : null);
  const hotPath = hot ? highlightPath(hot) : '';
  const crumb = framed ? ancestorChain(framed) : [];
  const hits = useMemo(() => {
    if (!layout || !query.trim()) return [];
    return matchTreeNodes(layout.nodes, query, (name, node) => {
      if (node && node.rank === 'species') {
        const spoken = node.header ? spokenName(labelAt(plantLabels, node.header.id), name) : '';
        return spoken ? [spoken] : [];
      }
      return taxonVernaculars(taxonomy, name);
    });
  }, [layout, query, plantLabels, taxonomy]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      trackSearch('');
      return undefined;
    }
    const timer = setTimeout(() => trackSearch(trimmed, hits.length), 1000);
    return () => clearTimeout(timer);
  }, [query, hits.length]);

  useEffect(() => () => {
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
  }, []);

  function enterHover(node, event) {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    const canvas = canvasRef.current;
    const target = event && event.currentTarget;
    if (canvas && target && target.getBoundingClientRect) {
      const cr = canvas.getBoundingClientRect();
      const tr = target.getBoundingClientRect();
      hoverBoxRef.current = {
        id: node.id,
        left: tr.left - cr.left,
        right: tr.right - cr.left,
        cy: (tr.top + tr.bottom) / 2 - cr.top,
      };
    }
    setHover(node);
  }

  function keepHover() {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }

  function leaveHover(node) {
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      setHover((current) => (current === node ? null : current));
    }, 160);
  }

  function frame(node) {
    if (!node || !layout) return;
    const box = viewRef.current;
    const root = node === layout.root;
    modeRef.current = root ? 'fit' : 'free';
    setFramed(node);
    setCam(root ? fitCamera(layout, box.w, box.h) : frameCamera(node, box.w, box.h, layout));
    const want = root ? '' : node.name;
    lastFocusRef.current = want;
    if (hashName(location.hash) !== want) navigate(treePath(want, lang), { replace: true });
  }

  function nudge(dx, dy) {
    modeRef.current = 'free';
    setCam((current) => ({ ...current, x: current.x + dx, y: current.y + dy }));
  }

  function zoomBy(factor) {
    modeRef.current = 'free';
    const box = viewRef.current;
    const currentLayout = layoutRef.current;
    const minKx = fitScaleX(currentLayout, box.w);
    setCam((current) => {
      const curKx = current.kx ?? current.k;
      let cx = box.w / 2;
      if (currentLayout) {
        const left = Math.max(0, current.x);
        const right = Math.min(box.w, current.x + currentLayout.width * curKx);
        if (right > left) cx = Math.min(right, Math.max(left, cx));
      }
      return zoomCamera(current, cx, box.h / 2, current.k * factor, minKx);
    });
  }

  function onPointerDown(event) {
    if (event.button != null && event.button !== 0) return;
    if (event.target.closest('a, button, input, .tree-card, .tree-search, .tree-minimap')) return;
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      cam: camRef.current,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId || pinchRef.current) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    modeRef.current = 'free';
    setHover(null);
    setCam({ ...drag.cam, x: drag.cam.x + dx, y: drag.cam.y + dy });
  }

  function onPointerUp(event) {
    if (dragRef.current && dragRef.current.id === event.pointerId) dragRef.current = null;
  }

  function onTouchStart(event) {
    if (event.touches.length !== 2) return;
    const [a, b] = event.touches;
    pinchRef.current = {
      dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
      cam: camRef.current,
    };
  }

  function chooseHit(node) {
    const trimmed = query.trim();
    if (trimmed.length >= 2) trackSearch(trimmed, hits.length);
    trackTreeSelect(node.name, node.rank, 'tree_search');
    setSearchOpen(false);
    setHover(null);
    frame(node);
  }

  function fit() {
    if (!layout) return;
    modeRef.current = 'fit';
    lastFocusRef.current = '';
    setFramed(layout.root);
    const box = viewRef.current;
    const nextCam = fitCamera(layout, box.w, box.h);
    setCam(nextCam);
    writeTreeState({ cam: nextCam, mode: 'fit', framedId: layout.root.id, focus: '' });
    navigate(treePath('', lang), { replace: true });
  }

  useEffect(() => {
    const onKey = (event) => {
      const inField = event.target.closest && event.target.closest('input, textarea, select');
      if (inField) {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setActiveHit((index) => Math.min(index + 1, Math.max(hits.length - 1, 0)));
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setActiveHit((index) => Math.max(index - 1, 0));
        } else if (event.key === 'Enter' && hits[activeHit]) {
          event.preventDefault();
          chooseHit(hits[activeHit].node);
        } else if (event.key === 'Escape') {
          setSearchOpen(false);
        }
        return;
      }
      if (event.key === '+' || event.key === '=') zoomBy(1.2);
      else if (event.key === '-' || event.key === '_') zoomBy(1 / 1.2);
      else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        nudge(40, 0);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        nudge(-40, 0);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        nudge(0, 40);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        nudge(0, -40);
      } else if (event.key === '0') fit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const kx = cam.kx ?? cam.k;
  const percent = Math.round(cam.k * 100);
  const cardNode =
    hover && (hover.rank === 'family' || hover.rank === 'genus' || hover.rank === 'species') ? hover : null;
  let cardStyle = null;
  if (cardNode && view.w) {
    const width = 220;
    const estHeight = cardNode.rank === 'species' ? 320 : 150;
    const box = hoverBoxRef.current && hoverBoxRef.current.id === cardNode.id ? hoverBoxRef.current : null;
    const anchorLeft = box ? box.left : cardNode.x * kx + cam.x;
    const anchorRight = box ? box.right : anchorLeft + Math.max(48, String(cardNode.name || '').length * 7.8 + 16);
    const anchorY = box ? box.cy : cardNode.y * cam.k + cam.y;
    const rightSide = anchorRight + 10;
    const leftSide = anchorLeft - width - 10;
    const left = rightSide + width <= view.w - 12 ? rightSide : Math.max(8, leftSide);
    const top = Math.max(8, Math.min(anchorY - (cardNode.rank === 'species' ? 80 : 24), Math.max(8, view.h - estHeight)));
    cardStyle = { left, top };
  }
  const cardPlate = cardNode && cardNode.rank === 'species' && cardNode.header ? headerPlateRel(cardNode.header) : '';
  const cardLabel = cardNode
    ? cardNode.rank === 'species'
      ? cardNode.header
        ? spokenName(labelAt(plantLabels, cardNode.header.id), cardNode.name)
        : ''
      : taxonLabel(taxonomy, cardNode.name)
    : '';
  const cardVernacular =
    cardLabel && cardNode && cardLabel.toLowerCase() !== cardNode.name.toLowerCase() ? cardLabel : '';

  let map = null;
  if (layout && view.w) {
    const rawX = ((-cam.x / kx) / layout.width) * 100;
    const rawY = ((-cam.y / cam.k) / layout.height) * 100;
    const rawW = (view.w / kx / layout.width) * 100;
    const rawH = (view.h / cam.k / layout.height) * 100;
    const x1 = Math.max(0, Math.min(100, rawX));
    const y1 = Math.max(0, Math.min(100, rawY));
    const x2 = Math.max(0, Math.min(100, rawX + rawW));
    const y2 = Math.max(0, Math.min(100, rawY + rawH));
    const w = Math.max(x2 - x1, 4);
    const h = Math.max(y2 - y1, 3);
    map = {
      x: Math.min(x1, 100 - w),
      y: Math.min(y1, 100 - h),
      w,
      h,
    };
  }

  return (
    <div className="tree-page">
      <div className="tree-toolbar">
        <div className="tree-titles">
          <div className="kicker">APG IV</div>
          <h1>{t.classification}</h1>
        </div>
        <div className="tree-search">
          <label className="tree-search-box">
            <span className="sr-only">{t.tree_search}</span>
            <input
              value={query}
              placeholder={t.tree_search}
              role="combobox"
              aria-expanded={searchOpen && hits.length > 0}
              aria-controls="tree-search-list"
              aria-autocomplete="list"
              onChange={(event) => {
                setQuery(event.target.value);
                setSearchOpen(true);
                setActiveHit(0);
              }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setSearchOpen(false)}
            />
          </label>
          {searchOpen && query.trim() ? (
            <ul className="tree-search-list" id="tree-search-list" role="listbox">
              {hits.length ? (
                hits.map((hit, index) => {
                  const vernacular =
                    hit.node.rank === 'species'
                      ? hit.node.header
                        ? spokenName(labelAt(plantLabels, hit.node.header.id), hit.node.name)
                        : ''
                      : taxonLabel(taxonomy, hit.node.name);
                  const show =
                    vernacular && vernacular.toLowerCase() !== hit.node.name.toLowerCase() ? vernacular : '';
                  return (
                    <li key={hit.node.id} role="option" aria-selected={index === activeHit}>
                      <button
                        type="button"
                        className={index === activeHit ? 'on' : ''}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => chooseHit(hit.node)}
                      >
                        <span className={hit.node.rank === 'genus' || hit.node.rank === 'species' ? 'latin' : ''}>
                          {hit.node.name}
                        </span>
                        <span className="muted">
                          {show ? show + ' · ' : ''}
                          {rankWord(hit.node.rank, t)}
                          {hit.node.rank !== 'species' ? ' · ' + hit.node.count.toLocaleString(lang) : ''}
                        </span>
                      </button>
                    </li>
                  );
                })
              ) : (
                <li className="muted tree-search-empty">{t.tree_no_match}</li>
              )}
            </ul>
          ) : null}
        </div>
        {counts ? (
          <div className="tree-meta">
            {t.plants_count(counts.species)}
            {' · '}
            {counts.families.toLocaleString(lang)} {t.families}
            {' · '}
            {counts.genera.toLocaleString(lang)} {t.genera}
          </div>
        ) : null}
        <div className="tree-zoom">
          <button type="button" onClick={() => zoomBy(1 / 1.2)} aria-label={t.tree_zoom_out}>
            −
          </button>
          <span className="tree-pct">{percent}%</span>
          <button type="button" onClick={() => zoomBy(1.2)} aria-label={t.tree_zoom_in}>
            +
          </button>
          <button type="button" className="tree-fit" onClick={fit}>
            {t.tree_fit}
          </button>
        </div>
      </div>
      {crumb.length > 1 ? (
        <nav className="tree-crumb" aria-label={t.classification}>
          {crumb.map((node, index) => (
            <span key={node.id}>
              {index ? <span className="sep">/</span> : null}
              {index === crumb.length - 1 ? (
                <b>{node.name}</b>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    trackTreeSelect(node.name, node.rank, 'tree_crumb');
                    frame(node);
                  }}
                >
                  {node.name}
                </button>
              )}
            </span>
          ))}
        </nav>
      ) : null}
      <div
        className="tree-canvas"
        dir="ltr"
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onTouchStart={onTouchStart}
        onTouchEnd={() => {
          pinchRef.current = null;
        }}
      >
        {hold ? (
          <p className="center-msg">{hold}</p>
        ) : layout ? (
          <>
            <svg className="tree-lines" aria-hidden="true">
              <title>{t.classification}</title>
              <g transform={`translate(${cam.x} ${cam.y}) scale(${kx} ${cam.k})`}>
                <path d={lines} className="tree-edge" />
                {hotPath ? <path d={hotPath} className="tree-edge hot" /> : null}
              </g>
            </svg>
            {labels.map((node) => {
              const rank = RANK_CLASS[node.rank] || 'clade';
              const style = {
                left: node.x * kx + cam.x,
                top: node.y * cam.k + cam.y,
              };
              const shown = labelShown(node, cam.k) && labelInView(node, cam, view.w, view.h);
              if (!shown) return null;
              const name = node.name;
              if (node.rank === 'family' || node.rank === 'genus' || node.rank === 'species') {
                const to =
                  node.rank === 'family'
                    ? familyPath(name, lang)
                    : node.rank === 'genus'
                      ? genusPath(name, lang)
                      : plantPath(name, lang);
                return (
                  <Link
                    key={node.id}
                    className={'tree-label ' + rank + (hover === node ? ' hot' : '')}
                    style={style}
                    to={to}
                    onClick={() => trackTreeSelect(node.name, node.rank, 'tree_label')}
                    onMouseEnter={(event) => enterHover(node, event)}
                    onMouseLeave={() => leaveHover(node)}
                  >
                    {name}
                    {node.rank !== 'species' ? (
                      <span className="tree-count">{node.count.toLocaleString(lang)}</span>
                    ) : null}
                  </Link>
                );
              }
              return (
                <button
                  key={node.id}
                  type="button"
                  className={'tree-label ' + rank}
                  style={style}
                  onClick={() => {
                    trackTreeSelect(node.name, node.rank, 'tree_node');
                    frame(node);
                  }}
                  onMouseEnter={(event) => enterHover(node, event)}
                  onMouseLeave={() => leaveHover(node)}
                >
                  {name}
                  <span className="tree-count">{node.count.toLocaleString(lang)}</span>
                </button>
              );
            })}
            {cardNode && cardStyle ? (
              <div
                className={'tree-card' + (cardNode.rank === 'species' ? ' tree-card-species' : '')}
                style={cardStyle}
                onMouseEnter={keepHover}
                onMouseLeave={() => leaveHover(cardNode)}
              >
                {cardPlate ? (
                  <Link
                    className="tree-card-plate"
                    to={plantPath(cardNode.name, lang)}
                    onClick={() => trackTreeSelect(cardNode.name, cardNode.rank, 'tree_card')}
                  >
                    <PlateImage rel={cardPlate} preferred="grid" alt="" />
                  </Link>
                ) : null}
                <div className="kicker">{rankWord(cardNode.rank, t)}</div>
                <div
                  className={
                    cardNode.rank === 'genus' || cardNode.rank === 'species' ? 'latin tree-card-name' : 'tree-card-name'
                  }
                >
                  {cardNode.name}
                </div>
                {cardVernacular ? <div className="tree-card-common">{cardVernacular}</div> : null}
                {cardNode.rank !== 'species' ? (
                  <div className="muted">{t.plants_count(cardNode.count)}</div>
                ) : null}
                <Link
                  className="tree-card-open"
                  to={
                    cardNode.rank === 'family'
                      ? familyPath(cardNode.name, lang)
                      : cardNode.rank === 'genus'
                        ? genusPath(cardNode.name, lang)
                        : plantPath(cardNode.name, lang)
                  }
                  onClick={() => trackTreeSelect(cardNode.name, cardNode.rank, 'tree_card')}
                >
                  {cardNode.rank === 'family'
                    ? t.tree_open_family
                    : cardNode.rank === 'genus'
                      ? t.tree_open_genus
                      : t.tree_open_species}{' '}
                  →
                </Link>
              </div>
            ) : null}
            <div className="tree-hint">{t.tree_hint}</div>
            {map ? (
              <button
                type="button"
                className="tree-minimap"
                aria-label={t.tree_minimap}
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  const u = (event.clientX - rect.left) / rect.width;
                  const v = (event.clientY - rect.top) / rect.height;
                  const wx = u * layout.width;
                  const wy = v * layout.height;
                  modeRef.current = 'free';
                  setCam((current) => ({
                    ...current,
                    x: view.w / 2 - wx * (current.kx ?? current.k),
                    y: view.h / 2 - wy * current.k,
                  }));
                }}
              >
                <span className="tree-minimap-inner">
                  <svg viewBox={`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="none">
                    <path d={lines} />
                    {hotPath ? <path d={hotPath} className="hot" /> : null}
                  </svg>
                  <span
                    className="tree-minimap-view"
                    style={{
                      left: map.x + '%',
                      top: map.y + '%',
                      width: map.w + '%',
                      height: map.h + '%',
                    }}
                  />
                </span>
              </button>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

function rankWord(rank, t) {
  if (rank === 'family') return t.family;
  if (rank === 'genus') return t.genus;
  if (rank === 'species') return t.taxonomy_species || 'Species';
  if (rank === 'order') return t.tree_order;
  return t.tree_group;
}

