// Buyurtmalar sahifasi: chaqiruvlar paneli, statistika, buyurtma kartalari
import { useState } from 'react';
import { Icon } from '../shared/icons.jsx';
import { CALL_TXT, NEXT, STATUS, isDone, isToday, timeAgo, useAdmin } from './AdminContext.jsx';
import { Empty, Switch } from './ui.jsx';

const FILTERS = [
  ['cooking', 'Tayyorlanmoqda', (o) => ['new', 'cooking'].includes(o.status)],
  ['history', 'Tarix', isDone],
  ['cancelled', 'Bekor', (o) => o.status === 'cancelled'],
];

// Mijoz menyusidagi «Ofitsiant» tugmasini yoqish/o'chirish
export function CallsSwitch({ big }) {
  const { data, patch, api, toast } = useAdmin();
  const on = data.settings.callsEnabled !== false;
  const set = async (v) => {
    try {
      const settings = await api('/api/admin/settings', { method: 'PUT', body: { ...data.settings, callsEnabled: v } });
      patch(() => ({ settings }));
      toast(v ? '«Ofitsiant» tugmasi mijozlar menyusida yoqildi' : '«Ofitsiant» tugmasi menyudan olib tashlandi');
    } catch (ex) { toast(ex.message, 'err'); }
  };
  return (
    <Switch checked={on} onChange={set} className={`calls-switch${big ? ' big' : ''}${on ? ' on' : ''}`} title="Mijoz menyusidagi «Ofitsiant» tugmasi">
      <span>{big ? (on ? 'Yoqilgan' : "O'chirilgan") : <>Ofitsiant chaqirish: <b>{on ? 'yoqilgan' : "o'chirilgan"}</b></>}</span>
    </Switch>
  );
}

function Calls({ calls, setCalls }) {
  const { api, toast } = useAdmin();
  if (!calls.length) return null;
  const done = async (id) => {
    try { await api(`/api/admin/calls/${id}`, { method: 'PATCH', body: {} }); setCalls((l) => l.filter((c) => c.id !== id)); toast('Chaqiruv bajarildi'); }
    catch (ex) { toast(ex.message, 'err'); }
  };
  return (
    <section className="calls">
      <div className="calls-head"><span className="ring"><Icon name="bell" /></span><b>Stollar chaqiryapti</b><em>{calls.length}</em></div>
      <div className="calls-list">
        {calls.map((c) => (
          <div key={c.id} className={`call ${c.type}`}>
            <div className="tbl"><div><small>Stol</small><b>{c.table}</b></div></div>
            <div className="call-txt"><b><Icon name={c.type === 'bill' ? 'cash' : 'bell'} />{CALL_TXT[c.type]}</b><small>{timeAgo(c.createdAt)}</small></div>
            <button className="btn btn-primary" type="button" onClick={() => done(c.id)}><Icon name="check" />Bajarildi</button>
          </div>
        ))}
      </div>
    </section>
  );
}

function OrderCard({ o, fresh }) {
  const { api, patch, toast, confirm, money } = useAdmin();
  const nx = NEXT[o.status];
  const setStatus = async (status) => {
    const run = async () => {
      try {
        const r = await api(`/api/admin/orders/${o.id}`, { method: 'PATCH', body: { status } });
        patch((d) => ({ orders: d.orders.map((x) => (x.id === o.id ? r : x)) }));
        toast(status === 'ready' ? `#${r.number} tayyor — tarixga o'tdi` : `#${r.number} — ${STATUS[status]}`);
      } catch (ex) { toast(ex.message, 'err'); }
    };
    if (status === 'cancelled') confirm('Buyurtmani bekor qilasizmi?', 'Bekor qilish', run); else run();
  };
  const del = () => confirm("Buyurtma tarixdan o'chirilsinmi?", "O'chirish", async () => {
    try { await api(`/api/admin/orders/${o.id}`, { method: 'DELETE' }); patch((d) => ({ orders: d.orders.filter((x) => x.id !== o.id) })); toast("O'chirildi"); }
    catch (ex) { toast(ex.message, 'err'); }
  });
  return (
    <article className={`ocard${fresh ? ' fresh' : ''}`}>
      <div className="ocard-top">
        <div className="tbl"><div><small>Stol</small><b>{o.table}</b></div></div>
        <div className="who"><b>#{o.number}{o.guest ? ` · ${o.guest}` : ''}</b><small>{timeAgo(o.createdAt)}</small></div>
        <span className={`pill ${isDone(o) ? 'ready' : o.status}`}>{STATUS[o.status]}</span>
      </div>
      <div className="ocard-items">
        {o.items.map((i, k) => <div key={k}><span><b>{i.qty}×</b>{i.name}</span><span>{money(i.price * i.qty)}</span></div>)}
      </div>
      {o.note && <div className="ocard-note">💬 {o.note}</div>}
      <div className="ocard-foot">
        <span className="sum">{money(o.total)}</span>
        {['new', 'cooking'].includes(o.status) && <button className="btn btn-danger" type="button" onClick={() => setStatus('cancelled')}>Bekor</button>}
        {nx && <button className="btn btn-primary" type="button" onClick={() => setStatus(nx[0])}><Icon name="check" />{nx[1]}</button>}
        {!nx && <button className="icon-b del" type="button" title="O'chirish" onClick={del}><Icon name="trash" /></button>}
      </div>
    </article>
  );
}

export default function Orders({ calls, setCalls, freshIds }) {
  const { data, money } = useAdmin();
  const [filter, setFilter] = useState('cooking');
  const all = data.orders;
  const today = all.filter((o) => isToday(o.createdAt));
  const revenue = today.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
  const activeTables = new Set(all.filter((o) => ['new', 'cooking'].includes(o.status)).map((o) => o.table)).size;
  const count = (f) => all.filter(f).length;
  const fn = (FILTERS.find((f) => f[0] === filter) || FILTERS[0])[2];
  const list = all.filter(fn);
  return (
    <>
      <Calls calls={calls} setCalls={setCalls} />
      <section className="stats">
        <div className="stat s1"><div className="ic"><Icon name="bell" /></div><small>Yangi buyurtmalar</small><b>{count((o) => o.status === 'new')}</b></div>
        <div className="stat s2"><div className="ic"><Icon name="receipt" /></div><small>Bugungi buyurtmalar</small><b>{today.length}</b></div>
        <div className="stat s3"><div className="ic"><Icon name="cash" /></div><small>Bugungi tushum</small><b>{money(revenue)}</b></div>
        <div className="stat s4"><div className="ic"><Icon name="table" /></div><small>Band stollar</small><b>{activeTables}</b></div>
      </section>
      <div className="toolbar">
        <div className="seg">
          {FILTERS.map(([k, label, f]) => <button key={k} type="button" className={k === filter ? 'on' : ''} onClick={() => setFilter(k)}>{label}<em>{count(f)}</em></button>)}
        </div>
        <div className="grow" />
        <CallsSwitch />
      </div>
      {list.length
        ? <div className="orders-grid">{list.map((o) => <OrderCard key={o.id} o={o} fresh={freshIds.has(o.id)} />)}</div>
        : <Empty icon="receipt" title="Buyurtmalar yo'q" sub="Mijozlar QR orqali buyurtma berganda shu yerda ko'rinadi" />}
    </>
  );
}
