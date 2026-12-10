// ============ Mijoz menyusi (QR skanerlanganda ochiladi) ============
import { useEffect, useRef, useState } from 'react';
import '../styles/menu.css';
import { Crest, Pine } from '../shared/brand.jsx';
import { Icon } from '../shared/icons.jsx';
import { MenuProvider, useMenu } from './MenuContext.jsx';
import { api } from './api.js';
import { LANGS, T } from './i18n.js';
import { Category, Home, Orders, go } from './pages.jsx';
import { openCall, openCart } from './sheets.jsx';

export default function MenuApp() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    let stop = () => {};
    (async () => {
      try {
        // Supabase moduli faqat menyu sahifasida yuklanadi
        const sb = await import('../lib/supabase.js');
        if (!sb.supabaseReady) { if (alive) setData(await api('/api/menu')); return; } // eski rejim
        // Sozlamalar va bannerlar serverdan (bo'lmasa standart), menyu esa to'g'ridan-to'g'ri Supabase'dan
        const base = await api('/api/menu').catch(() => null);
        const apply = async () => {
          const menu = await sb.fetchMenu();
          if (alive) setData((d) => ({
            settings: d?.settings || base?.settings || sb.DEFAULT_SETTINGS,
            banners: d?.banners || (base?.banners?.length ? base.banners : sb.DEFAULT_BANNERS),
            ...menu,
          }));
        };
        await apply();
        stop = sb.watchMenu(() => apply().catch(() => {}));
      } catch (e) { if (alive) setError(e.message); }
    })();
    return () => { alive = false; stop(); };
  }, []);
  if (error) return <div className="empty" style={{ paddingTop: '30vh' }}><b>Menyu yuklanmadi</b>{error}</div>;
  if (!data) return null;
  return (
    <MenuProvider data={data} setData={setData}>
      <div className="paper" aria-hidden="true" />
      <div className="corners" aria-hidden="true">
        {['tl', 'tr', 'bl', 'br'].map((c) => <Pine key={c} className={c} />)}
      </div>
      <Shell />
    </MenuProvider>
  );
}

function Shell() {
  const { lang } = useMenu();
  const [splash, setSplash] = useState(!lang);
  useEffect(() => { document.documentElement.lang = lang || 'uz'; }, [lang]);
  return (
    <>
      {splash ? <Splash onDone={() => setSplash(false)} /> : <Main onLang={() => setSplash(true)} />}
      <Sheet />
      <Toast />
    </>
  );
}

// ---------- Til tanlash ekrani ----------
function Splash({ onDone }) {
  const { data, lang, setLang, table } = useMenu();
  const s = data.settings;
  const l = lang || 'uz';
  useEffect(() => { document.body.classList.remove('in-app'); }, []);
  return (
    <section className="splash">
      <div className="splash-card">
        <div className="splash-crest"><Crest letter={s.name} size={128} /></div>
        <div className="brand-name">{s.name}</div>
        <div className="brand-tag"><span /><b>{s.tagline}</b><span /></div>
        <div className="brand-est">{s.established ? `EST · ${s.established}` : ''}</div>
        <h1 className="splash-title">{T[l].welcome}</h1>
        <p className="splash-sub">{T[l].choose}</p>
        <div className="lang-list">
          {LANGS.map((x) => (
            <button key={x.code} className={`lang-opt${x.code === lang ? ' active' : ''}`} type="button" onClick={() => { setLang(x.code); onDone(); }}>
              <span className="flag">{x.short}</span>{x.label}<Icon name="chevron" className="arr" />
            </button>
          ))}
        </div>
        {table && <div className="table-badge"><Icon name="plate" size={16} /> {T[l].table} № {table}</div>}
      </div>
      <footer className="splash-foot">v1.0 · Powered by IT TAT TEAM</footer>
    </section>
  );
}

// ---------- Hash marshrut ----------
function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => { setHash(window.location.hash); window.scrollTo({ top: 0, behavior: 'instant' }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash;
}

// ---------- Asosiy ilova ----------
function Main({ onLang }) {
  const ctx = useMenu();
  const { data, lang, t, count, total, money, bump, orders } = ctx;
  const s = data.settings;
  const hash = useHash();
  const [page, id] = hash.replace(/^#\/?/, '').split('/');
  const [query, setQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const barRef = useRef();

  useEffect(() => {
    document.body.classList.add('in-app');
    const on = () => setScrolled(window.scrollY > 6);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { document.title = `${s.name} — ${t('categories')}`; }, [s.name, t]);
  useEffect(() => { document.body.classList.toggle('has-cart', count > 0); }, [count]);
  useEffect(() => {
    const b = barRef.current;
    if (!b || !bump) return;
    b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }, [bump]);

  const recent = orders.length > 0 && Date.now() - (orders[0].createdAt || 0) < 1000 * 60 * 60 * 4;
  const back = () => { if (window.history.length > 1) window.history.back(); else go('#/'); };

  let view;
  if (page === 'c' && id) view = <Category id={id} />;
  else if (page === 'orders') view = <Orders />;
  else view = <Home query={query} setQuery={setQuery} />;

  return (
    <div className="app">
      <header className={`topbar${scrolled ? ' scrolled' : ''}`}>
        <div className="topbar-in">
          <button className={`back-btn${page ? '' : ' is-hidden'}`} type="button" aria-label={t('back')} onClick={back}>
            <span className="back-ic"><Icon name="left" /></span>
            <span className="back-txt">{t('back')}</span>
          </button>
          <a className="top-logo" href="#/" aria-label="Bosh sahifa">
            <span><Crest letter={s.name} size={42} /></span>
            <span className="top-name"><b>{s.name}</b><small>{s.tagline}</small></span>
          </a>
          <div className="top-actions">
            <button className="icon-btn" type="button" aria-label={t('myOrders')} onClick={() => go('#/orders')}>
              <Icon name="receipt" />
              {recent && <i className="dot" />}
            </button>
            <button className="lang-btn" type="button" onClick={onLang}>{lang.toUpperCase()}</button>
          </div>
        </div>
      </header>

      <main className="view" key={page + (id || '')}>{view}</main>

      {s.callsEnabled !== false && (
        <button className="call-fab" type="button" aria-label={t('callWaiter')} onClick={() => openCall(ctx)}>
          <Icon name="bell" /><span>{t('waiterShort')}</span>
        </button>
      )}

      {count > 0 && (
        <button className="cart-bar" ref={barRef} type="button" onClick={() => openCart(ctx)}>
          <span className="cart-bar-count">{count}</span>
          <span className="cart-bar-label">{t('viewCart')}</span>
          <span className="cart-bar-sum">{money(total)}</span>
        </button>
      )}
    </div>
  );
}

// ---------- Pastki oyna ----------
function Sheet() {
  const { sheet, closeSheet } = useMenu();
  const body = useRef();
  useEffect(() => {
    if (!sheet) return;
    document.body.style.overflow = 'hidden';
    if (body.current) body.current.scrollTop = 0;
    const onKey = (e) => e.key === 'Escape' && closeSheet();
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); };
  }, [sheet, closeSheet]);
  if (!sheet) return null;
  const { Comp, props, k } = sheet;
  return (
    <div className="sheet-wrap">
      <div className="sheet-backdrop" onClick={closeSheet} />
      <div className="sheet" role="dialog" aria-modal="true">
        <button className="sheet-close" type="button" aria-label="Yopish" onClick={closeSheet}><Icon name="x" /></button>
        <div className="sheet-body" ref={body}><Comp key={k} {...props} /></div>
      </div>
    </div>
  );
}

function Toast() {
  const { toastMsg } = useMenu();
  const show = toastMsg && !toastMsg.hide;
  return <div className={`toast${show ? ' show' : ''}${toastMsg?.err ? ' err' : ''}`} role="status" aria-live="polite">{toastMsg?.msg}</div>;
}
