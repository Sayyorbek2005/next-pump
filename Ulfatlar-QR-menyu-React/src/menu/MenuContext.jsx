// Mijoz ilovasining umumiy holati: til, menyu, savat, toast, pastki oyna
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { T } from './i18n.js';
import { money as fmt } from '../shared/brand.jsx';
import { store, urlTable } from './api.js';

const Ctx = createContext(null);
export const useMenu = () => useContext(Ctx);

export function MenuProvider({ data, setData, children }) {
  const [lang, setLangState] = useState(localStorage.getItem('qr_lang') || '');
  const [table, setTableState] = useState(urlTable || localStorage.getItem('qr_table') || '');
  const [cart, setCart] = useState(store.cart);
  const [orders, setOrdersState] = useState(store.orders);
  const [toastMsg, setToastMsg] = useState(null);
  const [sheet, setSheet] = useState(null); // { Comp, props }
  const [bump, setBump] = useState(0);
  const toastTimer = useRef();

  const t = useCallback((k) => (T[lang] || T.uz)[k] || T.uz[k] || k, [lang]);
  const L = useCallback((o) => (o && (o[lang] || o.uz)) || '', [lang]);
  const money = useCallback((v) => fmt(v, data?.settings?.currency || "so'm"), [data]);

  const toast = useCallback((msg, err) => {
    setToastMsg({ msg, err, k: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg((m) => (m ? { ...m, hide: true } : m)), 2200);
  }, []);

  const setLang = (l) => { localStorage.setItem('qr_lang', l); document.documentElement.lang = l; setLangState(l); };
  const setTable = (v) => { localStorage.setItem('qr_table', v); setTableState(v); };
  const setOrders = (v) => { store.orders = v; setOrdersState(v); };

  // menyudan olib tashlangan mahsulotlarni savatdan tozalash
  const products = data?.products || [];
  useEffect(() => {
    const clean = Object.fromEntries(Object.entries(cart).filter(([id]) => products.some((p) => p.id === id)));
    if (Object.keys(clean).length !== Object.keys(cart).length) setCart(clean);
  }, [products]); // eslint-disable-line
  useEffect(() => { store.cart = cart; }, [cart]);

  const setQty = useCallback((id, q, silent) => {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    const prev = cart[id] || 0;
    const next = { ...cart };
    if (q <= 0) delete next[id]; else next[id] = Math.min(99, q);
    setCart(next);
    if (q > prev) setBump((b) => b + 1);
    if (!silent && q > prev && prev === 0) toast(`${L(p.name)} ${t('added')}`);
  }, [cart, products, toast, L, t]);

  const lines = useMemo(() => Object.entries(cart)
    .map(([id, qty]) => ({ p: products.find((x) => x.id === id), qty }))
    .filter((x) => x.p), [cart, products]);
  const total = lines.reduce((s, x) => s + x.p.price * x.qty, 0);
  const count = lines.reduce((s, x) => s + x.qty, 0);

  const openSheet = useCallback((Comp, props = {}) => setSheet({ Comp, props, k: Date.now() }), []);
  const closeSheet = useCallback(() => setSheet(null), []);

  const value = {
    data, setData, lang, setLang, table, setTable, t, L, money,
    cart, setCart, setQty, lines, total, count, bump,
    orders, setOrders, toast, toastMsg, sheet, openSheet, closeSheet,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
