// ============ Admin panel (/login, /admin) ============
import { useEffect, useRef, useState } from 'react';
import '../styles/admin.css';
import { Crest, Pine } from '../shared/brand.jsx';
import { Icon } from '../shared/icons.jsx';
import { AdminProvider, CALL_TXT, beep, unlockAudio, useAdmin } from './AdminContext.jsx';
import Orders from './Orders.jsx';
import { Categories, Products } from './Products.jsx';
import QrCodes from './QrCodes.jsx';
import Settings from './Settings.jsx';

const TABS = {
  orders: ['Buyurtmalar', 'Stollardan kelgan buyurtmalar — har 5 soniyada yangilanadi', 'receiptLong'],
  products: ['Mahsulotlar', "Menyudagi taomlarni qo'shing, tahrirlang va o'chiring", 'food'],
  categories: ['Kategoriyalar', "Menyu bo'limlarini boshqarish", 'grid'],
  qr: ['QR kodlar', 'Har bir stol uchun QR kod yarating va yuklab oling', 'qr'],
  settings: ['Sozlamalar', "Restoran ma'lumotlari va xavfsizlik", 'gear'],
};

export default function AdminApp() {
  return (
    <AdminProvider>
      <Root />
      <Modal />
      <Toasts />
    </AdminProvider>
  );
}

function Root() {
  const { token, data, setData, api } = useAdmin();
  const [checking, setChecking] = useState(!!token);
  useEffect(() => {
    document.addEventListener('pointerdown', unlockAudio, { once: true });
  }, []);
  useEffect(() => {
    if (!token) { setData(null); setChecking(false); return; }
    setChecking(true);
    api('/api/admin/data').then(setData).catch(() => {}).finally(() => setChecking(false));
  }, [token]); // eslint-disable-line
  useEffect(() => {
    const want = data ? '/admin' : '/login';
    if (!checking && window.location.pathname !== want) window.history.replaceState(null, '', want + (data ? window.location.hash : ''));
  }, [data, checking]);
  if (checking) return null;
  return data ? <Shell /> : <Login />;
}

// ---------- Kirish sahifasi ----------
function Login() {
  const { api, setToken } = useAdmin();
  const [name, setName] = useState('');
  const [form, setForm] = useState({ username: '', password: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [errKey, setErrKey] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch('/api/menu').then((r) => r.json()).then((d) => {
      const n = d.settings?.name || 'Restoran';
      setName(n); document.title = `${n} — Admin`;
    }).catch(() => {});
  }, []);
  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const r = await api('/api/login', { method: 'POST', body: { username: form.username.trim(), password: form.password } });
      setToken(r.token);
    } catch (ex) { setErr(ex.message); setErrKey((k) => k + 1); setBusy(false); }
  };
  return (
    <section className="login">
      <aside className="login-art">
        <div className="login-art-pines"><Pine className="p1" /><Pine className="p2" /></div>
        <div className="login-art-in">
          <div><Crest letter={name} size={140} /></div>
          <div className="la-name">{name || 'Restoran'}</div>
          <div className="la-tag">Restaurant · Admin</div>
          <ul className="la-points">
            <li><i>✓</i> Buyurtmalar real vaqtda</li>
            <li><i>✓</i> Menyu va narxlarni boshqarish</li>
            <li><i>✓</i> Har bir stol uchun QR kod</li>
          </ul>
        </div>
      </aside>
      <div className="login-form-wrap">
        <form className="login-form" onSubmit={submit} autoComplete="on">
          <div className="lf-crest"><Crest letter={name} size={84} /></div>
          <h1>Xush kelibsiz</h1>
          <p className="muted">Boshqaruv paneliga kirish uchun ma'lumotlaringizni kiriting</p>
          <label className="inp">
            <span>Login</span>
            <div className="inp-box">
              <Icon name="user" />
              <input autoFocus autoComplete="username" required placeholder="admin" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} />
            </div>
          </label>
          <label className="inp">
            <span>Parol</span>
            <div className="inp-box">
              <Icon name="lock" />
              <input type={show ? 'text' : 'password'} autoComplete="current-password" required placeholder="••••••••" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
              <button type="button" className="eye" aria-label="Parolni ko'rsatish" onClick={() => setShow((v) => !v)}><Icon name="eye" /></button>
            </div>
          </label>
          {err && <div className="form-err" key={errKey}>{err}</div>}
          <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>{busy ? 'Tekshirilmoqda...' : 'Kirish'}</button>
          <a className="to-menu" href="/" target="_blank" rel="noopener noreferrer">Mijoz menyusini ochish →</a>
        </form>
        <footer className="login-foot">v1.0 · Powered by IT TAT TEAM</footer>
      </div>
    </section>
  );
}

// ---------- Hash orqali tab ----------
function useTab() {
  const read = () => { const h = window.location.hash.replace('#', ''); return TABS[h] ? h : 'orders'; };
  const [tab, setTabState] = useState(read);
  useEffect(() => {
    const on = () => setTabState(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const setTab = (t) => { window.history.replaceState(null, '', '#' + t); setTabState(t); window.scrollTo({ top: 0 }); };
  return [tab, setTab];
}

function readSet(key) { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return new Set(); } }

// ---------- Panel ----------
function Shell() {
  const { data, patch, api, toast, confirm, setToken, setData, money } = useAdmin();
  const [tab, setTab] = useTab();
  const [calls, setCalls] = useState([]);
  const [live, setLive] = useState(true);
  const [sound, setSound] = useState(localStorage.getItem('adm_sound') !== '0');
  const [freshIds, setFreshIds] = useState(new Set());
  const seen = useRef(readSet('adm_seen'));
  const seenCalls = useRef(readSet('adm_seen_calls'));
  const soundRef = useRef(sound);
  const titleTimer = useRef();
  const s = data.settings;

  useEffect(() => { document.title = `${s.name} — Admin panel`; }, [s.name]);
  useEffect(() => { soundRef.current = sound; }, [sound]);

  const flashTitle = (n) => {
    clearInterval(titleTimer.current);
    const base = document.title; let on = false, k = 0;
    titleTimer.current = setInterval(() => {
      document.title = (on = !on) ? `🔔 (${n}) Yangi buyurtma` : base;
      if (++k > 12 || (!document.hidden && k > 4)) { clearInterval(titleTimer.current); document.title = base; }
    }, 900);
  };

  // Buyurtmalar va chaqiruvlarni har 5 soniyada tekshirish
  useEffect(() => {
    // birinchi yuklanishda mavjud buyurtmalarni "ko'rilgan" deb belgilash
    if (!seen.current.size) data.orders.forEach((o) => seen.current.add(o.id));
    localStorage.setItem('adm_seen', JSON.stringify([...seen.current].slice(-500)));
    let alive = true;
    const pollCalls = async (first) => {
      try {
        const list = await api('/api/admin/calls');
        const open = list.filter((c) => c.status === 'open');
        const fresh = open.filter((c) => !seenCalls.current.has(c.id));
        if (fresh.length && !first) {
          if (soundRef.current) beep();
          fresh.forEach((c) => toast(CALL_TXT[c.type], 'gold', `🔔 Stol ${c.table}`));
          flashTitle(fresh.length);
        }
        fresh.forEach((c) => seenCalls.current.add(c.id));
        localStorage.setItem('adm_seen_calls', JSON.stringify([...seenCalls.current].slice(-300)));
        if (alive) setCalls(open);
      } catch { /* */ }
    };
    const pollOrders = async () => {
      try {
        const orders = await api('/api/admin/orders');
        if (!alive) return;
        setLive(true);
        const fresh = orders.filter((o) => !seen.current.has(o.id));
        if (fresh.length) {
          if (soundRef.current) beep();
          fresh.forEach((o) => toast(`Stol ${o.table} · ${o.items.length} xil taom · ${money(o.total)}`, 'gold', `Yangi buyurtma #${o.number}`));
          fresh.forEach((o) => seen.current.add(o.id));
          localStorage.setItem('adm_seen', JSON.stringify([...seen.current].slice(-500)));
          flashTitle(fresh.length);
          setFreshIds(new Set(fresh.map((o) => o.id)));
        }
        patch(() => ({ orders }));
        await pollCalls();
      } catch { if (alive) setLive(false); }
    };
    pollCalls(true);
    const iv = setInterval(pollOrders, 5000);
    return () => { alive = false; clearInterval(iv); clearInterval(titleTimer.current); };
  }, []); // eslint-disable-line

  const badge = data.orders.filter((o) => o.status === 'new').length + calls.length;

  const toggleSound = () => {
    const v = !sound;
    setSound(v); localStorage.setItem('adm_sound', v ? '1' : '0');
    if (v) beep();
    toast(v ? 'Ovozli bildirishnoma yoqildi' : "Ovoz o'chirildi");
  };
  const logout = () => confirm('Tizimdan chiqasizmi?', 'Chiqish', () => {
    api('/api/admin/logout', { method: 'POST' }).catch(() => {});
    setToken(''); setData(null);
  });

  return (
    <div className="shell">
      <aside className="side">
        <div className="side-brand">
          <span><Crest letter={s.name} size={46} /></span>
          <div><b>{s.name}</b><small>Admin panel</small></div>
        </div>
        <nav className="side-nav">
          {Object.entries(TABS).map(([k, [title, , icon]]) => (
            <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              <Icon name={icon} /><span>{title}</span>
              {k === 'orders' && badge > 0 && <em className="nbadge">{badge}</em>}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <a className="side-link" href="/" target="_blank" rel="noopener noreferrer"><Icon name="external" />Menyuni ko'rish</a>
          <button className="side-link" type="button" onClick={logout}><Icon name="logout" />Chiqish</button>
        </div>
      </aside>

      <div className="main">
        <header className="head">
          <div>
            <h1>{TABS[tab][0]}</h1>
            <p className="muted">{TABS[tab][1]}</p>
          </div>
          <div className="head-right">
            <span className={`live${live ? '' : ' off'}`}><i />Jonli</span>
            <button className={`sound-btn${sound ? '' : ' muted'}`} type="button" title="Ovozli bildirishnoma" onClick={toggleSound}><Icon name="sound" /></button>
            <div className="avatar">{(data.username || 'A').charAt(0)}</div>
          </div>
        </header>
        <main className="content">
          {tab === 'orders' && <Orders calls={calls} setCalls={setCalls} freshIds={freshIds} />}
          {tab === 'products' && <Products />}
          {tab === 'categories' && <Categories />}
          {tab === 'qr' && <QrCodes />}
          {tab === 'settings' && <Settings />}
        </main>
      </div>
    </div>
  );
}

// ---------- Modal va toastlar ----------
function Modal() {
  const { modal, closeModal } = useAdmin();
  useEffect(() => {
    if (!modal) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && closeModal();
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); };
  }, [modal, closeModal]);
  if (!modal) return null;
  const { title, Comp, props, small, k } = modal;
  return (
    <div className="modal-wrap">
      <div className="modal-bg" onClick={closeModal} />
      <div className={`modal${small ? ' sm' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-head"><h3>{title}</h3><button className="x" type="button" aria-label="Yopish" onClick={closeModal}><Icon name="x" /></button></div>
        <div className="modal-body"><Comp key={k} {...props} /></div>
      </div>
    </div>
  );
}

function Toasts() {
  const { toasts } = useAdmin();
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}${t.out ? ' out' : ''}`}><div>{t.title && <b>{t.title}</b>}{t.msg}</div></div>
      ))}
    </div>
  );
}
