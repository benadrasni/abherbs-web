import { useEffect } from 'react';
import { appleSmartBanner } from '../appLink.mjs';
import {
  INDEXED_LANGS,
  RTL,
  canonicalUrl,
  contentPath,
  hreflangOf,
  hreflangUrls,
  isKnownRoute,
} from '../lib';

function setLink(rel, href, hreflang) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement('link');
    tag.setAttribute('rel', rel);
    if (hreflang) tag.setAttribute('hreflang', hreflang);
    document.head.appendChild(tag);
  }
  tag.setAttribute('href', href);
}

function setMetaProperty(property, content) {
  let tag = document.head.querySelector(`meta[property="${property}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('property', property);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function setMetaName(name, content) {
  let tag = document.head.querySelector(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('name', name);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function removeSelector(selector) {
  document.head.querySelectorAll(selector).forEach((node) => node.remove());
}

export default function SeoHead({ lang, pathname, search, description }) {
  useEffect(() => {
    document.documentElement.lang = hreflangOf(lang);
    document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';

    if (!isKnownRoute(pathname)) {
      removeSelector('link[rel="canonical"]');
      removeSelector('link[rel="alternate"][hreflang]');
      removeSelector('meta[property="og:url"]');
      setMetaName('robots', 'noindex');
      return;
    }

    removeSelector('meta[name="robots"]');
    const params = new URLSearchParams(search || '');
    const plant = params.get('plant');
    const path = plant ? `/plant/${plant}` : pathname;
    const indexed = INDEXED_LANGS.includes(lang);
    const canon = canonicalUrl(path, indexed ? lang : 'en');
    setLink('canonical', canon);
    setMetaProperty('og:url', canon);
    setMetaName('apple-itunes-app', appleSmartBanner(canon));

    const page = contentPath(pathname);
    if (page === '/' && !plant && description) setMetaName('description', description);

    removeSelector('link[rel="alternate"][hreflang]');
    if (indexed && !page.startsWith('/list/')) {
      const urls = hreflangUrls(path);
      Object.keys(urls).forEach((code) => setLink('alternate', urls[code], code));
    }
  }, [lang, pathname, search, description]);

  return null;
}
