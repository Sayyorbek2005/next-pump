// Mijoz sahifalari: bosh sahifa, kategoriya, buyurtmalarim
import { useEffect, useRef, useState } from 'react';
import { Img } from '../shared/brand.jsx';
import { Icon } from '../shared/icons.jsx';
import { useMenu } from './MenuContext.jsx';
import { api } from './api.js';
import { Empty, PopCard, ProdCard } from './parts.jsx';
import { openOrder } from './sheets.jsx';
import Hero from './Hero.jsx';

export const go = (hash) => { window.location.hash = hash; };

// ---------- Bosh sahifa ----------
export function Home({ query, setQuery }) {
  const { data, t, L } = useMenu();
  const { settings: s, categories, products } = data;
  const pops = products.filter((p) => p.popular);
  const inp = useRef();
  const q = query.trim().toLowerCase();
  const found = q
    ? products.filter((p) => [p.name.uz, p.name.ru, p.name.en, L(p.desc)].some((x) => String(x || '').toLowerCase().includes(q)))
    : [];

  return (
    <>
      <Hero />
      <label className="search">
        <Icon name="search" />
        <input ref={inp} type="search" placeholder={t('search')} value={query} autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
        {query && <button className="clear" type="button" aria-label={t('clear')} onClick={() => { setQuery(''); inp.current.focus(); }}><Icon name="x" /></button>}
      </label>

      {q ? (
        <>
          <div className="sec-head"><h2>{t('results')}</h2><small>{found.length} {t('items')}</small></div>
          {found.length
            ? <div className="prod-grid">{found.map((p) => <ProdCard key={p.id} p={p} />)}</div>
            : <Empty icon="search" title={t('noResults')} sub={t('noResultsSub')} />}
        </>
      ) : (
        <>
          <div className="sec-head"><h2>{t('categories')}</h2><small>{products.length} {t('items')}</small></div>
          <div className="cat-grid">
            {categories.map((c) => (
              <button key={c.id} className="cat-card" type="button" onClick={() => go(`#/c/${c.id}`)}>
                <Img src={c.image} alt={L(c.name)} letter={L(c.name).charAt(0)} />
                <span className="cat-count">{products.filter((p) => p.categoryId === c.id).length}</span>
                <span className="cat-name">{L(c.name)}</span>
              </button>
            ))}
          </div>

          {pops.length > 0 && (
            <>
              <div className="sec-head"><h2>{t('popular')}</h2></div>
              <div className="pop-row">{pops.map((p) => <PopCard key={p.id} p={p} />)}</div>
            </>
          )}

          <section className="about">
            <p>{L(s.about)}</p>
            {s.established && <div className="est-ribbon"><span />{t('est')} · {s.established}<span /></div>}
            <div className="info-row">
              {s.hours && <span><Icon name="clock" />{s.hours}</span>}
              {s.phone && <span><Icon name="phone" />{s.phone}</span>}
              {s.address && <span><Icon name="pin" />{s.address}</span>}
            </div>
          </section>
        </>
      )}
    </>
  );
}

// ---------- Kategoriya sahifasi ----------
export function Category({ id }) {
  const { data, t, L } = useMenu();
  const chips = useRef();
  const cat = data.categories.find((c) => c.id === id);
  const list = data.products.filter((p) => p.categoryId === id);
  useEffect(() => {
    if (!cat) go('#/');
    chips.current?.querySelector('.chip.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
  }, [id, cat]);
  if (!cat) return null;
  return (
    <>
      <nav className="chips" ref={chips}>
        {data.categories.map((c) => (
          <button key={c.id} className={`chip${c.id === id ? ' on' : ''}`} type="button" onClick={() => go(`#/c/${c.id}`)}>{L(c.name)}</button>
        ))}
      </nav>
      <div className="page-title"><h1>{L(cat.name)}</h1><span>{list.length} {t('items')}</span></div>
      {list.length
        ? <div className="prod-grid">{list.map((p) => <ProdCard key={p.id} p={p} />)}</div>
        : <Empty icon="plate" title={t('noResults')} />}
    </>
  );
}

// ---------- Buyurtmalarim ----------
export function Orders() {
  const ctx = useMenu();
  const { orders, setOrders, t, lang, money, sheet } = ctx;
  const [list, setList] = useState(null);

  useEffect(() => {
    let alive = true;
    if (!orders.length) { setList([]); return; }
    Promise.all(orders.map((o) => api(`/api/orders/${o.id}`).catch(() => null))).then((r) => {
      if (!alive) return;
      const ok = r.filter(Boolean);
      setList(ok);
      if (ok.length !== orders.length) setOrders(ok.map((o) => ({ id: o.id, number: o.number, createdAt: o.createdAt })));
    });
    return () => { alive = false; };
  }, [orders.length, sheet]); // eslint-disable-line

  return (
    <>
      <div className="page-title"><h1>{t('myOrders')}</h1></div>
      <div>
        {list === null ? (
          <><div className="sk" style={{ height: 90, marginTop: 12 }} /><div className="sk" style={{ height: 90, marginTop: 12 }} /></>
        ) : list.length ? list.map((o) => (
          <div key={o.id} className="order-card" onClick={() => openOrder(ctx, o.id)}>
            <div className="row"><b>{t('orderNo')} #{o.number}</b><span className={`pill ${o.status}`}>{t('st_' + o.status)}</span></div>
            <div className="row">
              <small>{t('table')} {o.table} · {new Date(o.createdAt).toLocaleString(lang === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</small>
              <b>{money(o.total)}</b>
            </div>
          </div>
        )) : <Empty icon="receipt" title={t('noOrders')} sub={t('noOrdersSub')} />}
      </div>
    </>
  );
}
