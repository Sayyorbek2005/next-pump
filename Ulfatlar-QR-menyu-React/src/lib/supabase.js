// ============================================================
//  Supabase bilan ulanish (brauzer tomoni)
//  Menyu ma'lumotlari Supabase'dagi `menyu` jadvalidan to'g'ridan-to'g'ri o'qiladi.
//
//  Kalitlarni 2 usuldan biri bilan kiriting:
//   1) .env fayliga:  VITE_SUPABASE_URL va VITE_SUPABASE_ANON_KEY   (tavsiya etiladi)
//   2) yoki pastdagi ikkita o'zgaruvchiga to'g'ridan-to'g'ri yozing
//
//  Kerakli kalit: Supabase → Project Settings → API Keys → "Publishable key"
//  (eski loyihalarda "anon public"). SECRET / service_role kalitni bu yerga QO'YMANG!
// ============================================================
import { createClient } from '@supabase/supabase-js';

// ====== SHU YERGA KALITLARNI QO'YING (yoki .env ishlating) ======
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://lmftkzxwoeooufcwlrkj.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_pREZCOXxMKYCRiTPCXCQWg_qoiKxETZ';
// ================================================================

// Kalit kiritilmagan bo'lsa, ilova eski rejimda (/api/menu) ishlayveradi
export const supabaseReady = !!SUPABASE_URL && !!SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('SHU_YERGA');

export const supabase = supabaseReady
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

// ---------- Standart sozlamalar (serverdan kelmasa) ----------
export const DEFAULT_SETTINGS = {
  name: 'Ulfatlar', tagline: 'Restaurant', established: '2010', currency: "so'm",
  about: {
    uz: "Ulfatlar restorani ko'p yillik tarixga ega bo'lib, har bir mehmon o'zini alohida his qiladigan shinam maskan.",
    ru: 'Ресторан «Ulfatlar» имеет многолетнюю историю — уютное место, где каждый гость чувствует себя особенным.',
    en: 'Ulfatlar has a long history — a cozy place where every guest feels special.',
  },
  phone: '', address: '', hours: '', callsEnabled: true,
};
export const DEFAULT_BANNERS = [
  'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=900&q=70&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=900&q=70&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1544025162-d76694265947?w=900&q=70&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=900&q=70&auto=format&fit=crop',
];

// ---------- `menyu` jadvali ⇄ frontend ob'ekti ----------
// Jadval ustunlari: id, category, name, ingredients, weight_gr, price
// (+ ixtiyoriy: image, available, popular — supabase/menyu.sql qo'shadi)

// Kategoriya nomidan barqaror (URL uchun xavfsiz) id yasaydi. api/_lib/db.js dagi bilan bir xil bo'lishi shart!
export function catId(name) {
  let h = 5381;
  for (const ch of String(name)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return 'c_' + h.toString(36);
}
const tr = (v) => ({ uz: v, ru: v, en: v });

export const toProduct = (r) => ({
  id: String(r.id),
  categoryId: catId(r.category),
  name: tr(r.name || ''),
  desc: tr(r.ingredients || ''),
  price: Number(r.price) || 0,
  image: r.image || '',
  available: r.available !== false,
  popular: !!r.popular,
  weight: r.weight_gr ? `${r.weight_gr} г` : '',
  createdAt: Number(r.id) || 0,
});

export function buildCategories(rows, extra = []) {
  const first = new Map(); // kategoriya nomi → birinchi uchragan id
  for (const r of rows) if (r.category && !first.has(r.category)) first.set(r.category, r.id);
  const extraBy = new Map(extra.map((c) => [c.name, c]));
  for (const c of extra) if (!first.has(c.name)) first.set(c.name, Number.MAX_SAFE_INTEGER);
  return [...first.keys()]
    .map((name, i) => {
      const e = extraBy.get(name);
      return { id: catId(name), name: tr(name), image: e?.image || '', order: e?.sort_order ?? i + 1 };
    })
    .sort((a, b) => a.order - b.order);
}

// Menyuni o'qish: { categories, products }
export async function fetchMenu() {
  if (!supabase) throw new Error('Supabase kaliti kiritilmagan (src/lib/supabase.js yoki .env)');
  const { data, error } = await supabase.from('menyu').select('*').order('id', { ascending: true });
  if (error) throw new Error(`Supabase xatosi: ${error.message}`);
  const rows = (data || []).filter((r) => r.available !== false);
  // menyu_categories — ixtiyoriy jadval (kategoriya rasmi/tartibi). Yo'q bo'lsa e'tiborsiz qoldiriladi.
  const extra = await supabase.from('menyu_categories').select('*');
  const categories = buildCategories(rows, extra.error ? [] : extra.data || []);
  const used = new Set(rows.map((r) => catId(r.category)));
  return { categories: categories.filter((c) => used.has(c.id)), products: rows.map(toProduct) };
}

// Jadval o'zgarganda (Realtime) menyuni avtomatik yangilash. Bekor qilish funksiyasini qaytaradi.
// Realtime yoqilmagan bo'lsa ham xato bermaydi — shunchaki yangilanmaydi.
export function watchMenu(onChange) {
  if (!supabase) return () => {};
  let t;
  const ch = supabase
    .channel('menyu-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menyu' }, () => {
      clearTimeout(t);
      t = setTimeout(onChange, 400);
    })
    .subscribe();
  return () => { clearTimeout(t); supabase.removeChannel(ch); };
}
