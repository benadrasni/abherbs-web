import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { pageview } from './analytics';
import { loadLabels, loadPlantIndex, loadTaxonomyLabels } from './api';
import AnalyticsConsent from './components/AnalyticsConsent';
import AppBanner from './components/AppBanner';
import Footer from './components/Footer';
import Header from './components/Header';
import SeoHead from './components/SeoHead';
import { uiText } from './copy';
import languages from './languages';
import {
  PATH_LANGS,
  compactHeaders,
  contentPath,
  decodeRouteParam,
  detectLang,
  indexHeadersById,
  langFromPath,
  normPath,
  normalizeLang,
  plantPath,
  readLangCookie,
  withLang,
  writeLangCookie,
} from './lib';
import { shouldSaveScrollOnLeave } from './scrollRestore.mjs';
import AboutPage from './pages/AboutPage';
import FamiliesPage from './pages/FamiliesPage';
import GeneraPage from './pages/GeneraPage';
import FamilyPage from './pages/FamilyPage';
import HomePage from './pages/HomePage';
import IdentifyPage from './pages/IdentifyPage';
import ListPage from './pages/ListPage';
import PlantPage from './pages/PlantPage';
import PrivacyPage from './pages/PrivacyPage';
import TreePage from './pages/TreePage';

function routeNeedsIndex(pathname) {
  const path = contentPath(pathname);
  return (
    path === '/' ||
    path === '/about' ||
    path === '/identify' ||
    path === '/families' ||
    path === '/genera' ||
    path === '/tree' ||
    path.startsWith('/family/') ||
    path.startsWith('/genus/') ||
    path.startsWith('/list/')
  );
}

function routeNeedsLabels(pathname) {
  const path = contentPath(pathname);
  return (
    path === '/' ||
    path === '/identify' ||
    path === '/tree' ||
    path.startsWith('/family/') ||
    path.startsWith('/genus/') ||
    path.startsWith('/list/')
  );
}

function samePlace(location, dest) {
  const url = new URL(dest, 'https://whatsthatflower.com');
  return (
    normPath(url.pathname) === normPath(location.pathname) &&
    url.search === location.search &&
    url.hash === (location.hash || '')
  );
}

function joinPath(path, params, hash) {
  const q = params.toString();
  if (!q) return path + hash;
  return path + '?' + q + hash;
}

function migratedLocation(location) {
  const params = new URLSearchParams(location.search);
  const hash = location.hash || '';
  let pathname = location.pathname;
  const parts = normPath(pathname).split('/').filter(Boolean);

  if (parts[0] === 'en') {
    params.delete('lang');
    pathname = parts.length === 1 ? '/' : '/' + parts.slice(1).join('/');
  }

  const qLangRaw = params.get('lang');
  if (qLangRaw) {
    const pathLang = langFromPath(pathname);
    const qLang = normalizeLang(qLangRaw, languages);
    params.delete('lang');
    if (pathLang === 'en') pathname = withLang(contentPath(pathname), qLang);
  }

  const qPlant = params.get('plant');
  if (qPlant) {
    params.delete('plant');
    const name = String(qPlant).replace(/_/g, ' ').trim();
    if (name) pathname = plantPath(name, langFromPath(pathname));
  }

  const plantSeg = contentPath(pathname).split('/').filter(Boolean);
  if (plantSeg[0] === 'plant' && plantSeg[1] && plantSeg[1].includes('_')) {
    const name = decodeRouteParam(plantSeg[1]).replace(/_/g, ' ').trim();
    if (name) pathname = plantPath(name, langFromPath(pathname));
  }

  if (normPath(pathname) === '/' && !params.get('plant')) {
    const preferred = normalizeLang(readLangCookie(), languages);
    if (PATH_LANGS.includes(preferred)) pathname = withLang('/', preferred);
  }

  const dest = joinPath(pathname, params, hash);
  return dest === joinPath(location.pathname, new URLSearchParams(location.search), hash) ? null : dest;
}

function StripEn() {
  const location = useLocation();
  const rest = location.pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  return <Navigate to={`${rest}${location.search}${location.hash}`} replace />;
}

function NotFoundPage({ lang, t }) {
  useEffect(() => {
    document.title = `${t.page_not_found} — ${t.app_name}`;
    let tag = document.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', 'description');
      document.head.appendChild(tag);
    }
    const desc = `${t.page_not_found} ${t.seo_home || t.app_name}`.trim();
    tag.setAttribute('content', desc.slice(0, 240));
  }, [t.page_not_found, t.app_name, t.seo_home]);
  return (
    <div className="page">
      <p className="center-msg">{t.page_not_found}</p>
      <Footer lang={lang} t={t} />
    </div>
  );
}

const PAGE_SCROLL_KEY = 'wtf-page-scroll';
const pageScrollPositions = new Map();
let pageScrollHydrated = false;

function pageScrollKey(location) {
  return normPath(location.pathname);
}

function loadPageScrolls() {
  if (!pageScrollHydrated) {
    pageScrollHydrated = true;
    try {
      const raw = JSON.parse(sessionStorage.getItem(PAGE_SCROLL_KEY) || '{}');
      Object.entries(raw).forEach(([k, v]) => pageScrollPositions.set(k, Number(v) || 0));
    } catch (err) {
      // private mode / quota
    }
  }
  return pageScrollPositions;
}

function savePageScroll(key, y) {
  const positions = loadPageScrolls();
  positions.set(key, y);
  try {
    sessionStorage.setItem(PAGE_SCROLL_KEY, JSON.stringify(Object.fromEntries(positions)));
  } catch (err) {
    // private mode / quota
  }
}

const SCROLL_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'PageDown',
  'PageUp',
  'Home',
  'End',
  ' ',
]);

function usePageScroll(location) {
  const navigationType = useNavigationType();
  const navTypeRef = useRef(navigationType);
  navTypeRef.current = navigationType;
  const prevKey = useRef(pageScrollKey(location));
  const restoring = useRef(false);
  const restoreState = useRef({ target: 0, placedY: 0, rafDone: false, finish: null });
  const key = pageScrollKey(location);

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    let frame = 0;
    const persist = (leaving = false) => {
      if (
        leaving
          ? !shouldSaveScrollOnLeave(restoring.current, restoreState.current, window.scrollY)
          : restoring.current
      ) {
        return;
      }
      savePageScroll(prevKey.current, window.scrollY);
    };
    const onPageHide = () => persist(true);
    const onScroll = () => {
      if (restoring.current) {
        const state = restoreState.current;
        if (state.rafDone) {
          const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          const clamped = Math.min(state.target, max);
          const y = window.scrollY;
          if (Math.abs(y - state.placedY) > 1 && Math.abs(y - clamped) > 1) {
            if (state.finish) state.finish();
            else restoring.current = false;
          }
        }
      }
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        persist();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onPageHide);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  useLayoutEffect(() => {
    const prev = prevKey.current;
    if (prev !== key) {
      if (shouldSaveScrollOnLeave(restoring.current, restoreState.current, window.scrollY)) {
        savePageScroll(prev, window.scrollY);
      }
      prevKey.current = key;
    }
    // About always opens at the top. Plants does too when opened from another
    // page, so a saved catalog offset is not reused. Back still restores it.
    const path = contentPath(key);
    const openAtTop = path === '/about' || (path === '/' && navTypeRef.current !== 'POP');
    if (path === '/' && openAtTop) savePageScroll(key, 0);
    const y = openAtTop ? 0 : (loadPageScrolls().get(key) || 0);
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let ro = null;
    let timer = 0;
    restoring.current = true;
    const state = { target: y, placedY: 0, rafDone: false, finish: null };
    restoreState.current = state;
    const isTallEnough = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return max >= y - 1;
    };
    const place = () => {
      if (cancelled) return;
      window.scrollTo(0, y);
      state.placedY = window.scrollY;
    };
    const teardown = () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      if (ro) {
        ro.disconnect();
        ro = null;
      }
      window.clearTimeout(timer);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
      window.removeEventListener('keydown', onKeyDown);
      if (restoreState.current === state) {
        state.finish = null;
      }
    };
    const finish = () => {
      restoring.current = false;
      teardown();
    };
    state.finish = finish;
    const stop = () => {
      finish();
    };
    const onKeyDown = (event) => {
      if (SCROLL_KEYS.has(event.key)) stop();
    };
    place();
    // The browser can move the scroll again after this layout pass.
    raf1 = requestAnimationFrame(() => {
      place();
      raf2 = requestAnimationFrame(() => {
        place();
        state.rafDone = true;
        if (y <= 0 || isTallEnough()) finish();
      });
    });
    window.addEventListener('wheel', stop, { passive: true, once: true });
    window.addEventListener('touchmove', stop, { passive: true, once: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    if (y <= 0) {
      return teardown;
    }
    const root = document.documentElement;
    ro = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
        place();
        if (isTallEnough()) {
          if (ro) {
            ro.disconnect();
            ro = null;
          }
          if (state.rafDone) finish();
        }
      })
      : null;
    if (ro) ro.observe(root);
    timer = window.setTimeout(stop, 2500);
    return teardown;
  }, [key]);
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  usePageScroll(location);

  useEffect(() => {
    // The history listener is attached in a parent layout effect. Redirecting here, not in
    // useLayoutEffect, is what lets the router follow the replaced URL.
    const dest = migratedLocation(location);
    if (dest && !samePlace(location, dest)) {
      navigate(dest, { replace: true });
    }
  }, [location, navigate]);

  const lang = detectLang(location.pathname, location.search, languages);
  const t = useMemo(() => uiText(lang), [lang]);
  const queryPlant = new URLSearchParams(location.search).get('plant');
  const needsIndex = !queryPlant && routeNeedsIndex(location.pathname);
  const needsLabels = !queryPlant && routeNeedsLabels(location.pathname);
  const [catalog, setCatalog] = useState({ status: 'loading' });
  const [labels, setLabels] = useState(null);
  const [taxonomy, setTaxonomy] = useState(null);

  useEffect(() => {
    if (!needsIndex) return undefined;
    let live = true;
    setCatalog((prev) => (prev.status === 'ready' ? prev : { status: 'loading' }));
    loadPlantIndex()
      .then((index) => {
        if (live) setCatalog({ status: 'ready', raw: index.raw || [] });
      })
      .catch(() => {
        if (live) setCatalog((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
      });
    return () => {
      live = false;
    };
  }, [needsIndex]);

  useEffect(() => {
    if (!needsLabels) return undefined;
    let live = true;
    loadLabels(lang)
      .then((data) => {
        if (live) setLabels(data);
      });
    return () => {
      live = false;
    };
  }, [needsLabels, lang]);

  useEffect(() => {
    let live = true;
    loadTaxonomyLabels(lang)
      .then((data) => {
        if (live) setTaxonomy(data && typeof data === 'object' ? data : null);
      });
    return () => {
      live = false;
    };
  }, [lang]);

  useEffect(() => {
    if (location.hash === '#app') {
      navigate(withLang('/identify', lang), { replace: true });
    }
  }, [location.hash, lang, navigate]);

  useEffect(() => {
    // Redirects replace the address bar before this effect. Wait until this render shows that URL,
    // so the page title belongs to the page being recorded.
    const settled = {
      pathname: window.location.pathname,
      search: window.location.search,
      hash: window.location.hash || '',
    };
    if ((location.hash || '') === '#app' || settled.hash === '#app') return;
    if (migratedLocation(location) || migratedLocation(settled)) return;
    if (normPath(location.pathname) !== normPath(settled.pathname) || location.search !== settled.search) {
      return;
    }
    pageview(settled, t.app_name);
  }, [location.pathname, location.search, location.hash, t.app_name]);

  const headers = useMemo(
    () => (catalog.status === 'ready' ? compactHeaders(catalog.raw) : null),
    [catalog]
  );
  const headersById = useMemo(() => indexHeadersById(headers), [headers]);

  const setLang = (next) => {
    writeLangCookie(next);
    const params = new URLSearchParams(location.search);
    params.delete('lang');
    const rest = contentPath(location.pathname);
    const q = params.toString();
    navigate(withLang(rest, next) + (q ? `?${q}` : '') + (location.hash || ''));
  };

  const home = queryPlant ? (
    <PlantPage lang={lang} t={t} requestedName={queryPlant} taxonomy={taxonomy} />
  ) : (
    <HomePage
      lang={lang}
      t={t}
      headers={headers}
      headersById={headersById}
      labels={labels}
      taxonomy={taxonomy}
      status={catalog.status}
    />
  );

  const catalogRoutes = (prefix) => {
    const p = (seg) => (prefix ? `/${prefix}${seg}` : seg);
    return (
      <Fragment key={prefix || 'en'}>
        <Route
          path={p('/identify')}
          element={
            <IdentifyPage
              lang={lang}
              t={t}
              headers={headers}
              labels={labels}
              taxonomy={taxonomy}
              status={catalog.status}
            />
          }
        />
        <Route path={p('/about')} element={<AboutPage lang={lang} t={t} headers={headers} />} />
        <Route path={p('/privacy')} element={<PrivacyPage lang={lang} t={t} />} />
        <Route
          path={p('/families')}
          element={
            <FamiliesPage
              lang={lang}
              t={t}
              headers={headers}
              taxonomy={taxonomy}
              status={catalog.status}
            />
          }
        />
        <Route
          path={p('/genera')}
          element={
            <GeneraPage
              lang={lang}
              t={t}
              headers={headers}
              taxonomy={taxonomy}
              status={catalog.status}
            />
          }
        />
        <Route
          path={p('/tree')}
          element={
            <TreePage
              lang={lang}
              t={t}
              headers={headers}
              labels={labels}
              taxonomy={taxonomy}
              status={catalog.status}
            />
          }
        />
        <Route
          path={p('/family/:family')}
          element={
            <FamilyPage
              lang={lang}
              t={t}
              headers={headers}
              labels={labels}
              taxonomy={taxonomy}
              mode="family"
              status={catalog.status}
            />
          }
        />
        <Route
          path={p('/genus/:genus')}
          element={
            <FamilyPage
              lang={lang}
              t={t}
              headers={headers}
              labels={labels}
              taxonomy={taxonomy}
              mode="genus"
              status={catalog.status}
            />
          }
        />
        <Route
          path={p('/list/:name')}
          element={
            <ListPage
              lang={lang}
              t={t}
              headersById={headersById}
              labels={labels}
              taxonomy={taxonomy}
              status={catalog.status}
            />
          }
        />
        <Route path={p('/plant/:name')} element={<PlantPage lang={lang} t={t} taxonomy={taxonomy} />} />
        <Route path={p('/translate_flower')} element={<Navigate to={withLang('/', lang)} replace />} />
        <Route path={p('/translate_app')} element={<Navigate to={withLang('/', lang)} replace />} />
        <Route path={prefix ? `/${prefix}` : '/'} element={home} />
        {prefix ? <Route path={`/${prefix}/`} element={home} /> : null}
      </Fragment>
    );
  };

  return (
    <>
      <AppBanner t={t} />
      <Header lang={lang} t={t} onLang={setLang} />
      <SeoHead
        lang={lang}
        pathname={location.pathname}
        search={location.search}
        description={t.seo_home}
      />
      <Routes>
        <Route path="/en" element={<Navigate to="/" replace />} />
        <Route path="/en/*" element={<StripEn />} />
        {catalogRoutes('')}
        {PATH_LANGS.map((code) => catalogRoutes(code))}
        <Route path="*" element={<NotFoundPage lang={lang} t={t} />} />
      </Routes>
      <AnalyticsConsent lang={lang} t={t} />
    </>
  );
}
