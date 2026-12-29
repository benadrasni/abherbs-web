import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import languages from '../languages';
import { contentPath, withLang } from '../lib';

export default function Header({ lang, t, onLang }) {
  const barRef = useRef(null);
  const pathname = contentPath(useLocation().pathname);

  useLayoutEffect(() => {
    const node = barRef.current;
    if (!node) return undefined;
    const root = document.documentElement;
    const apply = () => {
      const h = Math.ceil(node.getBoundingClientRect().height);
      if (h > 0) root.style.setProperty('--bar-h', h + 'px');
    };
    apply();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(apply);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const nav = [
    { to: withLang('/', lang), label: t.plants, match: pathname === '/' || pathname.startsWith('/plant') || pathname.startsWith('/family') || pathname.startsWith('/genus') || pathname.startsWith('/genera') || pathname.startsWith('/list') },
    { to: withLang('/tree', lang), label: t.classification, match: pathname === '/tree' },
    { to: withLang('/identify', lang), label: t.identify, match: pathname === '/identify' },
    { to: withLang('/about', lang), label: t.about, match: pathname === '/about', optional: true },
  ];

  return (
    <header className="site-bar" ref={barRef}>
      <Link className="mark" to={withLang('/', lang)}>{t.app_name}</Link>
      <nav className="site-nav">
        {nav.map((item) => (
          <Link key={item.label} className={item.match ? 'on' : item.optional ? 'optional' : ''} to={item.to}>
            {item.label}
          </Link>
        ))}
        <select className="lang-select" value={lang} onChange={(e) => onLang(e.target.value)} aria-label={t.language}>
          {Object.keys(languages).map((code) => (
            <option key={code} value={code}>{languages[code]}</option>
          ))}
        </select>
      </nav>
    </header>
  );
}
