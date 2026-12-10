// Supabase mijozi va yordamchi funksiyalar (api/_lib — Vercel buni funksiya qilib ochmaydi)
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

// ====== KALITLAR ======
// Vercel'da Environment Variables orqali bering (tavsiya etiladi) yoki shu yerga yozing.
// ====== KALITLAR (faqat Environment Variables'dan) ======
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
const ADMIN_SECRET = process.env.ADMIN_SECRET;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !ADMIN_SECRET) {
  throw new Error('SUPABASE_URL, SUPABASE_SERVICE_KEY va ADMIN_SECRET env o\'zgaruvchilari kerak');
}
// ========================================================
export const httpError = (status, message, extra = {}) => Object.assign(new Error(message), { status, ...extra });

let client;
export function sb() {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

// Supabase javobini tekshiradi: xato bo'lsa tashlaydi, aks holda data qaytaradi
export function ok({ data, error }) {
  if (error) {
    console.error('Supabase xatosi:', error);
    throw httpError(500, "Ma'lumotlar bazasi xatosi");
  }
  return data;
}

// ---------- Parol va token ----------
export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
export function checkPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(String(password), salt, 64);
  const real = Buffer.from(hash, 'hex');
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}

// Vercel funksiyalarida xotira saqlanmaydi, shuning uchun sessiya o'rniga imzolangan token ishlatiladi.
const SESSION_MS = 1000 * 60 * 60 * 12;
const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (data) => crypto.createHmac('sha256', ADMIN_SECRET).update(data).digest('base64url');
// parol almashsa, eski tokenlar avtomatik bekor bo'lishi uchun parol hashidan izi olinadi
const stamp = (passwordHash) => crypto.createHash('sha256').update(String(passwordHash)).digest('hex').slice(0, 12);

export function makeToken(username, passwordHash) {
  const payload = b64(JSON.stringify({ u: username, v: stamp(passwordHash), exp: Date.now() + SESSION_MS }));
  return `${payload}.${sign(payload)}`;
}
export function verifyToken(token, admin) {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return false;
  const good = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return false;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return p.exp > Date.now() && p.u === admin.admin_username && p.v === stamp(admin.admin_password);
  } catch { return false; }
}

// ---------- Kichik yordamchilar ----------
export const uid = (p) => `${p}_${crypto.randomBytes(5).toString('hex')}`;
export const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);
export const i18n = (v, max) => ({ uz: str(v?.uz, max), ru: str(v?.ru, max), en: str(v?.en, max) });
export function cleanImage(v) {
  const s = String(v || '');
  if (!s) return '';
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(s) || /^https?:\/\//i.test(s)) return s;
  return '';
}

// ---------- Baza qatori ⇄ frontend ob'ekti ----------
// ---------- `menyu` jadvali ⇄ frontend ob'ekti ----------
// Jadval: id, category, name, ingredients, weight_gr, price  (+ image, available, popular — supabase/menyu.sql)
// Kategoriyalar alohida jadval emas: menyu.category ustunidagi noyob qiymatlar. Rasm/tartib — ixtiyoriy menyu_categories jadvalida.
// catId() src/lib/supabase.js dagi bilan bir xil bo'lishi shart!
export function catId(name) {
  let h = 5381;
  for (const ch of String(name)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return 'c_' + h.toString(36);
}
const tr = (v) => ({ uz: v, ru: v, en: v });
export const toProduct = (r) => ({
  id: String(r.id), categoryId: catId(r.category), name: tr(r.name || ''), desc: tr(r.ingredients || ''),
  price: Number(r.price) || 0, image: r.image || '', available: r.available !== false, popular: !!r.popular,
  weight: r.weight_gr ? `${r.weight_gr} г` : '', createdAt: Number(r.id) || 0,
});
export function buildCategories(rows, extra = []) {
  const first = new Map();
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
// Barcha menyu qatorlari + kategoriyalar ro'yxati
export async function loadMenyu(db, { onlyAvailable = false } = {}) {
  const rows = ok(await db.from('menyu').select('*').order('id', { ascending: true }));
  const ex = await db.from('menyu_categories').select('*'); // jadval bo'lmasa xato — e'tiborsiz
  const categories = buildCategories(rows, ex.error ? [] : ex.data || []);
  return { rows: onlyAvailable ? rows.filter((r) => r.available !== false) : rows, categories };
}
// Admin formasidagi "300 g" → 300 (weight_gr butun son)
export const weightToInt = (v) => { const n = parseInt(String(v || '').replace(/[^\d]/g, ''), 10); return n > 0 ? n : null; };

export const toOrder = (r) => ({
  id: r.id, number: r.number, table: r.table_no, items: r.items, note: r.note, guest: r.guest,
  total: r.total, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
});
export const toCall = (r) => ({
  id: r.id, table: r.table_no, type: r.type, status: r.status, createdAt: r.created_at,
  ...(r.done_at ? { doneAt: r.done_at } : {}),
});
