// Pastki oynalar (sheet): mahsulot, savat, buyurtma holati, ofitsiant chaqirish
import { useEffect, useRef, useState } from 'react';
import { Img } from '../shared/brand.jsx';
import { Icon } from '../shared/icons.jsx';
import { useMenu } from './MenuContext.jsx';
import { api, urlTable } from './api.js';
import { Empty } from './parts.jsx';

export const openProduct = (ctx, id) => ctx.openSheet(ProductSheet, { id });
export const openCart = (ctx) => ctx.openSheet(CartSheet);
export const openOrder = (ctx, id, initial, fresh) => ctx.openSheet(OrderSheet, { id, initial, fresh });
export const openCall = (ctx) => ctx.openSheet(CallSheet);

// ---------- Mahsulot tafsiloti ----------
function ProductSheet({ id }) {
  const { data, cart, setQty, closeSheet, toast, t, L, money } = useMenu();
  const p = data.products.find((x) => x.id === id);
  const [qty, setQ] = useState(Math.max(1, cart[id] || 1));
  if (!p) return null;
  const cat = data.categories.find((c) => c.id === p.categoryId);
  return (
    <div className="detail">
      <div className="detail-img"><Img src={p.image} alt={L(p.name)} letter={L(p.name).charAt(0)} /></div>
      <h3>{L(p.name)}</h3>
      <div className="meta">
        {cat && <span className="tag">{L(cat.name)}</span>}
        {p.weight && <span className="tag">{p.weight}</span>}
        {p.popular && <span className="tag gold">{t('hits')}</span>}
      </div>
      {L(p.desc) && <p>{L(p.desc)}</p>}
      <div className="price" style={{ marginTop: 12, fontSize: 22 }}>{money(p.price)}</div>
      <div className="detail-foot">
        <div className="stepper">
          <button type="button" aria-label="-" onClick={() => setQ(Math.max(1, qty - 1))}><Icon name="minus" /></button>
          <b className="qv">{qty}</b>
          <button type="button" className="plus" aria-label="+" onClick={() => setQ(Math.min(99, qty + 1))}><Icon name="plus" /></button>
        </div>
        <button className="btn-main" type="button" onClick={() => { closeSheet(); setQty(id, qty, true); toast(`${L(p.name)} ${t('added')}`); }}>
          <Icon name="bag" /><span>{t('addCart')} · {money(p.price * qty)}</span>
        </button>
      </div>
    </div>
  );
}

// ---------- Savat ----------
function CartSheet() {
  const ctx = useMenu();
  const { lines, total, count, setQty, table, setTable, t, L, money, toast, setCart, orders, setOrders } = ctx;
  const [fTable, setFTable] = useState(table);
  const [guest, setGuest] = useState(localStorage.getItem('qr_guest') || '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const tableRef = useRef();

  if (!lines.length) {
    return <><h3 className="sheet-title">{t('cart')}</h3><Empty icon="bag" title={t('cartEmpty')} sub={t('cartEmptySub')} /></>;
  }

  const placeOrder = async () => {
    const tb = fTable.trim();
    if (!tb) { toast(t('needTable'), true); tableRef.current?.focus(); return; }
    setBusy(true);
    localStorage.setItem('qr_guest', guest.trim());
    try {
      const order = await api('/api/orders', {
        method: 'POST',
        body: { table: tb, guest: guest.trim(), note, items: lines.map((x) => ({ id: x.p.id, qty: x.qty })) },
      });
      setTable(tb);
      setOrders([{ id: order.id, number: order.number, createdAt: order.createdAt }, ...orders]);
      setCart({});
      openOrder(ctx, order.id, order, true);
    } catch (err) {
      toast(err.message, true);
      setBusy(false);
    }
  };

  return (
    <>
      <h3 className="sheet-title">{t('cart')}</h3>
      <p className="sheet-sub">{table ? `${t('table')} № ${table} · ` : ''}{count} {t('items')}</p>
      <div>
        {lines.map(({ p, qty }) => (
          <div className="cart-item" key={p.id}>
            <div className="thumb"><Img src={p.image} alt={L(p.name)} letter={L(p.name).charAt(0)} /></div>
            <div><div className="nm">{L(p.name)}</div><div className="pr">{money(p.price)} × {qty} = <b>{money(p.price * qty)}</b></div></div>
            <div className="stepper">
              <button type="button" onClick={() => setQty(p.id, qty - 1)}><Icon name="minus" /></button>
              <b>{qty}</b>
              <button className="plus" type="button" onClick={() => setQty(p.id, qty + 1)}><Icon name="plus" /></button>
            </div>
          </div>
        ))}
      </div>
      <div className="field-row">
        <label className="field"><span>{t('tableNo')}</span>
          <input ref={tableRef} inputMode="numeric" maxLength={10} value={fTable} readOnly={!!urlTable} onChange={(e) => setFTable(e.target.value)} />
        </label>
        <label className="field"><span>{t('name')}</span>
          <input maxLength={60} value={guest} onChange={(e) => setGuest(e.target.value)} />
        </label>
      </div>
      <label className="field"><span>{t('note')}</span>
        <textarea rows={2} maxLength={300} placeholder={t('notePh')} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="summary">
        <div><span>{t('subtotal')}</span><span>{money(total)}</span></div>
        <div className="total"><span>{t('total')}</span><span>{money(total)}</span></div>
      </div>
      <div style={{ marginTop: 16, display: 'flex' }}>
        <button className="btn-main" type="button" disabled={busy} onClick={placeOrder}>
          <Icon name="check" /><span>{busy ? t('ordering') : t('order')}</span>
        </button>
      </div>
    </>
  );
}

// ---------- Buyurtma holati ----------
const STEPS = [{ k: 'new', ic: 'receipt' }, { k: 'cooking', ic: 'chef' }, { k: 'ready', ic: 'bell' }];

export function OrderSheet({ id, initial, fresh }) {
  const { data, t, L, money, closeSheet } = useMenu();
  const [o, setO] = useState(initial || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try { const r = await api(`/api/orders/${id}`); if (alive) setO(r); }
      catch { if (alive) setFailed(true); }
    };
    if (!initial) load();
    const iv = setInterval(load, 5000);
    return () => { alive = false; clearInterval(iv); };
  }, [id, initial]);

  if (!o) return failed ? <Empty icon="receipt" title={t('noOrders')} /> : <div className="sk" style={{ height: 260 }} />;
  const cancelled = o.status === 'cancelled';
  const isFresh = fresh && o.status === 'new';
  const si = STEPS.findIndex((s) => s.k === (o.status === 'served' ? 'ready' : o.status));
  return (
    <>
      <div className="status-head">
        <div className={`status-ic${cancelled ? ' cancel' : ''}`}><Icon name={cancelled ? 'x' : 'check'} /></div>
        <h3>{isFresh ? t('thanks') : t('st_' + o.status)}</h3>
        <p>{isFresh ? t('thanksSub') : `${t('table')} № ${o.table}`}</p>
        <span className="order-no">{t('orderNo')} #{o.number} · {t('table')} {o.table}</span>
      </div>
      {!cancelled && (
        <div className="steps">
          {STEPS.map((s, i) => (
            <div key={s.k} className={`step${i <= si ? ' done' : ''}${i === si && i < 2 ? ' now' : ''}`}><i><Icon name={s.ic} /></i>{t('st_' + s.k)}</div>
          ))}
        </div>
      )}
      <div className="order-lines">
        {o.items.map((i, n) => {
          const p = data.products.find((x) => x.id === i.id);
          return <div key={n}><span>{p ? L(p.name) : i.name} × {i.qty}</span><span>{money(i.price * i.qty)}</span></div>;
        })}
        <div><span>{t('total')}</span><span>{money(o.total)}</span></div>
      </div>
      {o.note && <p className="sheet-sub" style={{ marginTop: 10 }}>“{o.note}”</p>}
      <div style={{ marginTop: 16, display: 'flex' }}><button className="btn-main" type="button" onClick={closeSheet}>{t('toMenu')}</button></div>
    </>
  );
}

// ---------- Ofitsiantni chaqirish / hisob so'rash ----------
function CallSheet() {
  const { table, setTable, t, toast, closeSheet, setData } = useMenu();
  const [fTable, setFTable] = useState(table);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null); // { id, type, table, done }

  useEffect(() => {
    if (!sent || sent.done) return;
    const iv = setInterval(async () => {
      try { const c = await api(`/api/calls/${sent.id}`); if (c.status === 'done') setSent((s) => ({ ...s, done: true })); } catch { /* keyingi safar */ }
    }, 5000);
    return () => clearInterval(iv);
  }, [sent]);

  const send = async (type) => {
    const tb = (urlTable || fTable).trim();
    if (!tb) { toast(t('needTable'), true); return; }
    setBusy(true);
    try {
      const call = await api('/api/calls', { method: 'POST', body: { table: tb, type } });
      setTable(tb);
      setSent({ id: call.id, type, table: tb, done: false });
    } catch (err) {
      if (err.disabled) {
        // admin xizmatni o'chirib qo'ygan — tugmani yashiramiz
        setData((d) => ({ ...d, settings: { ...d.settings, callsEnabled: false } }));
        closeSheet(); toast(t('callOff'), true); return;
      }
      toast(err.message, true); setBusy(false);
    }
  };

  if (sent) {
    return (
      <>
        <div className="status-head">
          <div className="status-ic"><Icon name={sent.done ? 'check' : 'bell'} /></div>
          <h3>{sent.done ? t('callDone') : t('callSent')}</h3>
          <p>{sent.type === 'bill' ? t('callSentBill') : t('callSentWaiter')}</p>
          <span className="order-no">{t('table')} № {sent.table}</span>
        </div>
        <div style={{ marginTop: 20, display: 'flex' }}><button className="btn-main" type="button" onClick={closeSheet}>{t('ok')}</button></div>
      </>
    );
  }
  return (
    <>
      <h3 className="sheet-title">{t('svc')}</h3>
      <p className="sheet-sub">{t('svcSub')}</p>
      <div className="call-opts">
        <button className="call-opt" type="button" disabled={busy} onClick={() => send('waiter')}>
          <i><Icon name="bell" /></i><span><b>{t('callWaiter')}</b><small>{t('callWaiterSub')}</small></span><Icon name="chevron" className="arr" />
        </button>
        <button className="call-opt gold" type="button" disabled={busy} onClick={() => send('bill')}>
          <i><Icon name="receipt" /></i><span><b>{t('askBill')}</b><small>{t('askBillSub')}</small></span><Icon name="chevron" className="arr" />
        </button>
      </div>
      {urlTable
        ? <p className="sheet-sub" style={{ margin: '14px 0 0', textAlign: 'center' }}>{t('table')} № {table}</p>
        : <label className="field"><span>{t('tableNo')}</span><input inputMode="numeric" maxLength={10} value={fTable} onChange={(e) => setFTable(e.target.value)} /></label>}
    </>
  );
}
