// Admin panelning umumiy holati: token, ma'lumotlar, toast, modal, ovoz
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { money as fmt } from '../shared/brand.jsx';

const Ctx = createContext(null);
export const useAdmin = () => useContext(Ctx);

export const STATUS = { new: 'Yangi', cooking: 'Tayyorlanmoqda', ready: 'Tayyor', served: 'Tayyor', cancelled: 'Bekor qilingan' };
export const NEXT = { new: ['cooking', 'Qabul qilish'], cooking: ['ready', 'Tayyor'] };
export const CALL_TXT = { waiter: 'Ofitsiantni chaqiryapti', bill: "Hisobni so'rayapti" };
export const isDone = (o) => o.status === 'ready' || o.status === 'served';
export const isToday = (ts) => new Date(ts).toDateString() === new Date().toDateString();
export function timeAgo(ts) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return 'hozirgina';
  if (m < 60) return `${m} daqiqa oldin`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} soat oldin`;
  return new Date(ts).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) + ' ' + new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

// Ovozli signal (WebAudio)
let actx;
export function unlockAudio() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch { /* */ }
}
export function beep() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const now = actx.currentTime;
    [880, 1175, 1568].forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.25, now + i * 0.14 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.32);
      o.connect(g).connect(actx.destination); o.start(now + i * 0.14); o.stop(now + i * 0.14 + 0.35);
    });
  } catch { /* */ }
}

export function AdminProvider({ children }) {
  const [token, setTokenState] = useState(localStorage.getItem('adm_token') || '');
  const [data, setData] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [modal, setModal] = useState(null); // { title, Comp, props, small }
  const tokenRef = useRef(token);

  const setToken = (t) => {
    tokenRef.current = t;
    if (t) localStorage.setItem('adm_token', t); else localStorage.removeItem('adm_token');
    setTokenState(t);
  };

  const toast = useCallback((msg, type = '', title = '') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((l) => [...l, { id, msg, type, title }]);
    const life = type === 'gold' ? 5000 : 2600;
    setTimeout(() => setToasts((l) => l.map((x) => (x.id === id ? { ...x, out: true } : x))), life);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), life + 300);
  }, []);

  const api = useCallback(async (path, opts = {}) => {
    const res = await fetch(path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRef.current}` },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/api/login') { setToken(''); setData(null); throw new Error(body.error || 'Sessiya tugadi'); }
    if (!res.ok) throw new Error(body.error || 'Xatolik yuz berdi');
    return body;
  }, []);

  const openModal = useCallback((title, Comp, props = {}, small = false) => setModal({ title, Comp, props, small, k: Date.now() }), []);
  const closeModal = useCallback(() => setModal(null), []);
  const confirm = useCallback((text, okLabel, onOk) => openModal('Tasdiqlang', ConfirmBox, { text, okLabel, onOk }, true), [openModal]);

  // ma'lumotlarning bir qismini yangilash uchun qulay yordamchi
  const patch = useCallback((fn) => setData((d) => ({ ...d, ...fn(d) })), []);
  const money = (v) => fmt(v, data?.settings?.currency || "so'm");

  const value = { token, setToken, data, setData, patch, api, toast, toasts, modal, openModal, closeModal, confirm, money };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function ConfirmBox({ text, okLabel, onOk }) {
  const { closeModal } = useAdmin();
  return (
    <>
      <p style={{ margin: '0 0 6px', fontWeight: 600 }}>{text}</p>
      <div className="form-actions">
        <button className="btn btn-light" type="button" onClick={closeModal}>Yo'q</button>
        <button className="btn btn-primary" type="button" autoFocus style={{ background: 'linear-gradient(135deg,#d0573c,#a8371f)' }}
          onClick={() => { closeModal(); onOk(); }}>{okLabel}</button>
      </div>
    </>
  );
}
