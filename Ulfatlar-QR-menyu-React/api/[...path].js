// Vercel serverless funksiya: server/server.cjs dagi barcha /api/* endpointlar shu yerda.
// Ma'lumotlar Supabase (Postgres) da saqlanadi.
import crypto from 'node:crypto';
import {
  sb, ok, httpError, hashPassword, checkPassword, makeToken, verifyToken,
  uid, str, i18n, cleanImage, toProduct, toOrder, toCall, catId, loadMenyu, weightToInt,
} from './_lib/db.js';

const getConfig = async () => ok(await sb().from('config').select('*').eq('id', 1).single());

const publicSettings = (s) => {
  const { name, tagline, about, established, currency, phone, address, hours } = s;
  return { name, tagline, about, established, currency, phone, address, hours, callsEnabled: s.callsEnabled !== false };
};

// Menyu (mahsulotlar va kategoriyalar) Supabase'dagi `menyu` jadvalidan olinadi
const nameOf = (v) => str(v?.uz, 80) || str(v?.ru, 80) || str(v?.en, 80);

function readBody(req) {
  const b = req.body;
  if (b && typeof b === 'object') return b;
  if (typeof b === 'string' && b) {
    try { return JSON.parse(b); } catch { throw httpError(400, "Noto'g'ri JSON"); }
  }
  return {};
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const method = req.method;
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const send = (status, data) => res.status(status).json(data);
  const db = sb();

  // ---------- Ommaviy ----------
  if (method === 'GET' && url.pathname === '/api/menu') {
    const [cfg, menu] = await Promise.all([getConfig(), loadMenyu(db, { onlyAvailable: true })]);
    const used = new Set(menu.rows.map((r) => catId(r.category)));
    return send(200, {
      settings: publicSettings(cfg.settings),
      categories: menu.categories.filter((c) => used.has(c.id)),
      products: menu.rows.map(toProduct),
      banners: cfg.banners,
    });
  }

  if (method === 'POST' && url.pathname === '/api/orders') {
    const body = readBody(req);
    const table = str(body.table, 10);
    if (!table) return send(400, { error: 'Stol raqami kerak' });
    const wanted = (Array.isArray(body.items) ? body.items.slice(0, 60) : []).filter((it) => it && it.id);
    const ids = [...new Set(wanted.map((i) => parseInt(i.id, 10)).filter(Number.isInteger))];
    const prods = ids.length
      ? ok(await db.from('menyu').select('*').in('id', ids)).filter((r) => r.available !== false)
      : [];
    const items = [];
    for (const it of wanted) {
      const p = prods.find((x) => String(x.id) === String(it.id));
      const qty = Math.min(99, Math.max(1, parseInt(it.qty, 10) || 0));
      if (p && qty) items.push({ id: String(p.id), name: p.name, price: Number(p.price) || 0, qty });
    }
    if (!items.length) return send(400, { error: "Savat bo'sh" });
    const number = ok(await db.rpc('next_order_number'));
    const now = Date.now();
    const row = {
      id: uid('o'), number, table_no: table, items, note: str(body.note, 300), guest: str(body.guest, 60),
      total: items.reduce((s, i) => s + i.price * i.qty, 0), status: 'new', created_at: now, updated_at: now,
    };
    ok(await db.from('orders').insert(row));
    return send(201, toOrder(row));
  }

  if (method === 'GET' && parts[1] === 'orders' && parts[2]) {
    const r = ok(await db.from('orders').select('*').eq('id', parts[2]).maybeSingle());
    return r ? send(200, toOrder(r)) : send(404, { error: 'Buyurtma topilmadi' });
  }

  // Ofitsiantni chaqirish / hisobni so'rash
  if (method === 'POST' && url.pathname === '/api/calls') {
    const body = readBody(req);
    const table = str(body.table, 10);
    const type = body.type === 'bill' ? 'bill' : 'waiter';
    if (!table) return send(400, { error: 'Stol raqami kerak' });
    const cfg = await getConfig();
    if (cfg.settings.callsEnabled === false) return send(403, { error: "Ofitsiant chaqirish hozircha o'chirilgan", disabled: true });
    // shu stoldan shu turdagi ochiq chaqiruv bo'lsa, yangisini yaratmaymiz
    const open = ok(await db.from('calls').select('*').eq('table_no', table).eq('type', type).eq('status', 'open').limit(1));
    if (open.length) return send(200, toCall(open[0]));
    const row = { id: uid('k'), table_no: table, type, status: 'open', created_at: Date.now() };
    ok(await db.from('calls').insert(row));
    return send(201, toCall(row));
  }
  if (method === 'GET' && parts[1] === 'calls' && parts[2]) {
    const c = ok(await db.from('calls').select('*').eq('id', parts[2]).maybeSingle());
    return c ? send(200, toCall(c)) : send(404, { error: 'Topilmadi' });
  }

  if (method === 'POST' && url.pathname === '/api/login') {
    const body = readBody(req);
    const cfg = await getConfig();
    if (str(body.username, 60) !== cfg.admin_username || !checkPassword(body.password, cfg.admin_password)) {
      await new Promise((r) => setTimeout(r, 600));
      return send(401, { error: "Login yoki parol noto'g'ri" });
    }
    return send(200, { token: makeToken(cfg.admin_username, cfg.admin_password), username: cfg.admin_username });
  }

  // ---------- Admin (token kerak) ----------
  if (parts[1] !== 'admin') return send(404, { error: 'Topilmadi' });
  const cfg = await getConfig();
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!verifyToken(token, cfg)) return send(401, { error: 'Avval tizimga kiring' });
  const [, , resource, id] = parts;

  if (method === 'GET' && resource === 'data') {
    const [menu, orders] = await Promise.all([
      loadMenyu(db),
      db.from('orders').select('*').order('created_at', { ascending: false }).limit(300),
    ]);
    return send(200, {
      settings: cfg.settings, username: cfg.admin_username, categories: menu.categories,
      products: menu.rows.map(toProduct).reverse(), orders: ok(orders).map(toOrder), banners: cfg.banners,
    });
  }
  if (method === 'GET' && resource === 'orders') {
    const rows = ok(await db.from('orders').select('*').order('created_at', { ascending: false }).limit(300));
    return send(200, rows.map(toOrder));
  }
  if (method === 'POST' && resource === 'logout') {
    // token imzolangan va xotirada saqlanmaydi — brauzer uni o'zi o'chiradi
    return send(200, { ok: true });
  }

  // Mahsulotlar (menyu jadvali)
  if (resource === 'products') {
    if (method === 'POST' || method === 'PUT') {
      const b = readBody(req);
      const { categories } = await loadMenyu(db);
      const cat = categories.find((c) => c.id === str(b.categoryId, 40));
      const name = nameOf(b.name);
      if (!name) return send(400, { error: 'Mahsulot nomi kerak' });
      if (!cat) return send(400, { error: 'Kategoriyani tanlang' });
      const data = {
        category: cat.name.uz, name, ingredients: nameOf(b.desc) || null,
        weight_gr: weightToInt(b.weight), price: Math.max(0, Math.round(Number(b.price) || 0)),
        image: cleanImage(b.image), available: b.available !== false, popular: !!b.popular,
      };
      if (method === 'POST') {
        const row = ok(await db.from('menyu').insert(data).select().single());
        return send(201, toProduct(row));
      }
      const p = ok(await db.from('menyu').update(data).eq('id', Number(id)).select().maybeSingle());
      return p ? send(200, toProduct(p)) : send(404, { error: 'Mahsulot topilmadi' });
    }
    if (method === 'PATCH') {
      const b = readBody(req);
      const upd = {};
      if ('available' in b) upd.available = !!b.available;
      if ('popular' in b) upd.popular = !!b.popular;
      const q = Object.keys(upd).length
        ? db.from('menyu').update(upd).eq('id', Number(id)).select().maybeSingle()
        : db.from('menyu').select('*').eq('id', Number(id)).maybeSingle();
      const p = ok(await q);
      return p ? send(200, toProduct(p)) : send(404, { error: 'Mahsulot topilmadi' });
    }
    if (method === 'DELETE') {
      ok(await db.from('menyu').delete().eq('id', Number(id)));
      return send(200, { ok: true });
    }
  }

  // Kategoriyalar (menyu.category qiymatlari + ixtiyoriy menyu_categories jadvali: rasm va tartib)
  if (resource === 'categories') {
    if (method === 'POST' || method === 'PUT') {
      const b = readBody(req);
      const name = nameOf(b.name);
      if (!name) return send(400, { error: 'Kategoriya nomi kerak' });
      const { categories } = await loadMenyu(db);
      const old = method === 'PUT' ? categories.find((c) => c.id === id) : null;
      if (method === 'PUT' && !old) return send(404, { error: 'Kategoriya topilmadi' });
      if (categories.some((c) => c.name.uz === name && c.id !== old?.id)) return send(400, { error: 'Bunday kategoriya allaqachon bor' });
      const row = { name, image: cleanImage(b.image), sort_order: Number(b.order) || categories.length + 1 };
      if (old && old.name.uz !== name) {
        ok(await db.from('menyu').update({ category: name }).eq('category', old.name.uz));
        ok(await db.from('menyu_categories').delete().eq('name', old.name.uz));
      }
      ok(await db.from('menyu_categories').upsert(row, { onConflict: 'name' }));
      const out = { id: catId(name), name: i18n({ uz: name, ru: name, en: name }, 60), image: row.image, order: row.sort_order };
      return send(old ? 200 : 201, out);
    }
    if (method === 'DELETE') {
      const { categories } = await loadMenyu(db);
      const c = categories.find((x) => x.id === id);
      if (!c) return send(404, { error: 'Kategoriya topilmadi' });
      const { count, error } = await db.from('menyu').select('id', { count: 'exact', head: true }).eq('category', c.name.uz);
      if (error) throw error;
      if (count) return send(400, { error: "Bu kategoriyada mahsulotlar bor. Avval ularni o'chiring yoki ko'chiring." });
      ok(await db.from('menyu_categories').delete().eq('name', c.name.uz));
      return send(200, { ok: true });
    }
  }

  // Chaqiruvlar
  if (resource === 'calls') {
    if (method === 'GET') {
      const since = Date.now() - 864e5;
      const rows = ok(await db.from('calls').select('*')
        .or(`status.eq.open,created_at.gt.${since}`).order('created_at', { ascending: false }).limit(100));
      return send(200, rows.map(toCall));
    }
    if (method === 'PATCH' && id) {
      const c = ok(await db.from('calls').update({ status: 'done', done_at: Date.now() }).eq('id', id).select().maybeSingle());
      return c ? send(200, toCall(c)) : send(404, { error: 'Topilmadi' });
    }
  }

  // Buyurtmalar
  if (resource === 'orders' && id) {
    if (method === 'PATCH') {
      const b = readBody(req);
      if (!['new', 'cooking', 'ready', 'cancelled'].includes(b.status)) return send(400, { error: "Noto'g'ri holat" });
      const o = ok(await db.from('orders').update({ status: b.status, updated_at: Date.now() }).eq('id', id).select().maybeSingle());
      return o ? send(200, toOrder(o)) : send(404, { error: 'Buyurtma topilmadi' });
    }
    if (method === 'DELETE') {
      ok(await db.from('orders').delete().eq('id', id));
      return send(200, { ok: true });
    }
  }

  // Sozlamalar
  if (resource === 'settings' && method === 'PUT') {
    const b = readBody(req);
    const s = { ...cfg.settings };
    s.name = str(b.name, 60) || s.name;
    s.tagline = str(b.tagline, 60);
    s.about = i18n(b.about, 500);
    s.established = str(b.established, 10);
    s.currency = str(b.currency, 10) || "so'm";
    s.phone = str(b.phone, 30); s.address = str(b.address, 120); s.hours = str(b.hours, 40);
    if ('callsEnabled' in b) s.callsEnabled = !!b.callsEnabled;
    s.tables = Math.min(200, Math.max(1, parseInt(b.tables, 10) || s.tables || 12));
    ok(await db.from('config').update({ settings: s }).eq('id', 1));
    return send(200, s);
  }
  if (resource === 'password' && method === 'PUT') {
    const b = readBody(req);
    if (!checkPassword(b.current, cfg.admin_password)) return send(400, { error: "Joriy parol noto'g'ri" });
    if (String(b.next || '').length < 6) return send(400, { error: "Yangi parol kamida 6 belgi bo'lsin" });
    const upd = { admin_password: hashPassword(b.next) };
    if (str(b.username, 40)) upd.admin_username = str(b.username, 40);
    ok(await db.from('config').update(upd).eq('id', 1));
    return send(200, { ok: true });
  }

  return send(404, { error: 'Topilmadi' });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await route(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(err.status || 500).json({ error: err.status ? err.message : 'Server xatosi' });
  }
}
