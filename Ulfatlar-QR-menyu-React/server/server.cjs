// Restoran QR menyu — API server (tashqi paketlarsiz)
// Ishlab chiqishda: npm run dev  (React — 5173, API — 8095)
// Tayyor sayt:      npm run build && npm start  →  http://localhost:8095
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 8095;
const PUBLIC_DIR = path.join(__dirname, '..', 'dist'); // React build natijasi
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_BODY = 8 * 1024 * 1024; // rasm yuklash uchun 8MB

// ---------- Ma'lumotlar bazasi (JSON fayl) ----------
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function checkPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(String(password), salt, 64);
  const real = Buffer.from(hash, 'hex');
  return real.length === test.length && crypto.timingSafeEqual(real, test);
}
const uid = (p) => `${p}_${crypto.randomBytes(5).toString('hex')}`;

function loadDb() {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const seed = require('./seed.cjs');
    seed.admin.password = hashPassword(seed.admin.password);
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}
let db = loadDb();
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  }, 80);
}

const sessions = new Map(); // token -> muddati
const SESSION_MS = 1000 * 60 * 60 * 12;

// ---------- Yordamchilar ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json',
};
function send(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Fayl juda katta'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(Object.assign(new Error("Noto'g'ri JSON"), { status: 400 })); }
    });
    req.on('error', reject);
  });
}
function serveFile(res, file) {
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Topilmadi'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}
const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const i18n = (v, max) => ({ uz: str(v?.uz, max), ru: str(v?.ru, max), en: str(v?.en, max) });
const isAuthed = (req) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const exp = sessions.get(token);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(token); return false; }
  return true;
};
function cleanImage(v) {
  const s = String(v || '');
  if (!s) return '';
  if (/^data:image\/(png|jpe?g|webp);base64,/i.test(s) || /^https?:\/\//i.test(s)) return s;
  return '';
}
function publicSettings() {
  const { name, tagline, about, established, currency, phone, address, hours } = db.settings;
  return { name, tagline, about, established, currency, phone, address, hours, callsEnabled: db.settings.callsEnabled !== false };
}

// ---------- API ----------
async function api(req, res, url) {
  const method = req.method;
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]

  // --- Ommaviy ---
  if (method === 'GET' && url.pathname === '/api/menu') {
    return send(res, 200, {
      settings: publicSettings(),
      categories: [...db.categories].sort((a, b) => a.order - b.order),
      products: db.products.filter((p) => p.available),
      banners: db.banners,
    });
  }

  if (method === 'POST' && url.pathname === '/api/orders') {
    const body = await readBody(req);
    const table = str(body.table, 10);
    if (!table) return send(res, 400, { error: 'Stol raqami kerak' });
    const items = [];
    for (const it of Array.isArray(body.items) ? body.items.slice(0, 60) : []) {
      const p = db.products.find((x) => x.id === it.id && x.available);
      const qty = Math.min(99, Math.max(1, parseInt(it.qty, 10) || 0));
      if (p && qty) items.push({ id: p.id, name: p.name.uz, price: p.price, qty });
    }
    if (!items.length) return send(res, 400, { error: "Savat bo'sh" });
    db.orderSeq = (db.orderSeq || 1000) + 1;
    const order = {
      id: uid('o'), number: db.orderSeq, table,
      items, note: str(body.note, 300), guest: str(body.guest, 60),
      total: items.reduce((s, i) => s + i.price * i.qty, 0),
      status: 'new', createdAt: Date.now(), updatedAt: Date.now(),
    };
    db.orders.unshift(order);
    if (db.orders.length > 2000) db.orders.length = 2000;
    save();
    return send(res, 201, order);
  }

  if (method === 'GET' && parts[1] === 'orders' && parts[2]) {
    const o = db.orders.find((x) => x.id === parts[2]);
    return o ? send(res, 200, o) : send(res, 404, { error: 'Buyurtma topilmadi' });
  }

  // Ofitsiantni chaqirish / hisobni so'rash
  if (method === 'POST' && url.pathname === '/api/calls') {
    const body = await readBody(req);
    const table = str(body.table, 10);
    const type = body.type === 'bill' ? 'bill' : 'waiter';
    if (!table) return send(res, 400, { error: 'Stol raqami kerak' });
    if (db.settings.callsEnabled === false) return send(res, 403, { error: "Ofitsiant chaqirish hozircha o'chirilgan", disabled: true });
    db.calls = db.calls || [];
    // shu stoldan shu turdagi ochiq chaqiruv bo'lsa, yangisini yaratmaymiz
    const open = db.calls.find((c) => c.table === table && c.type === type && c.status === 'open');
    if (open) return send(res, 200, open);
    const call = { id: uid('k'), table, type, status: 'open', createdAt: Date.now() };
    db.calls.unshift(call);
    if (db.calls.length > 500) db.calls.length = 500;
    save();
    return send(res, 201, call);
  }
  if (method === 'GET' && parts[1] === 'calls' && parts[2]) {
    const c = (db.calls || []).find((x) => x.id === parts[2]);
    return c ? send(res, 200, c) : send(res, 404, { error: 'Topilmadi' });
  }

  if (method === 'POST' && url.pathname === '/api/login') {
    const body = await readBody(req);
    if (str(body.username, 60) !== db.admin.username || !checkPassword(body.password, db.admin.password)) {
      await new Promise((r) => setTimeout(r, 600));
      return send(res, 401, { error: "Login yoki parol noto'g'ri" });
    }
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, Date.now() + SESSION_MS);
    return send(res, 200, { token, username: db.admin.username });
  }

  // --- Admin (token kerak) ---
  if (parts[1] !== 'admin') return send(res, 404, { error: 'Topilmadi' });
  if (!isAuthed(req)) return send(res, 401, { error: 'Avval tizimga kiring' });
  const [, , resource, id] = parts;

  if (method === 'GET' && resource === 'data') {
    return send(res, 200, {
      settings: db.settings, username: db.admin.username,
      categories: [...db.categories].sort((a, b) => a.order - b.order),
      products: db.products, orders: db.orders.slice(0, 300), banners: db.banners,
    });
  }
  if (method === 'GET' && resource === 'orders') {
    return send(res, 200, db.orders.slice(0, 300));
  }
  if (method === 'POST' && resource === 'logout') {
    sessions.delete((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
    return send(res, 200, { ok: true });
  }

  // Mahsulotlar
  if (resource === 'products') {
    if (method === 'POST' || method === 'PUT') {
      const b = await readBody(req);
      const data = {
        categoryId: str(b.categoryId, 40), name: i18n(b.name, 80), desc: i18n(b.desc, 300),
        price: Math.max(0, Math.round(Number(b.price) || 0)), image: cleanImage(b.image),
        available: b.available !== false, popular: !!b.popular, weight: str(b.weight, 30),
      };
      if (!data.name.uz) return send(res, 400, { error: 'Mahsulot nomi kerak' });
      if (!db.categories.some((c) => c.id === data.categoryId)) return send(res, 400, { error: 'Kategoriyani tanlang' });
      if (method === 'POST') {
        const p = { id: uid('p'), ...data, createdAt: Date.now() };
        db.products.unshift(p); save(); return send(res, 201, p);
      }
      const p = db.products.find((x) => x.id === id);
      if (!p) return send(res, 404, { error: 'Mahsulot topilmadi' });
      Object.assign(p, data); save(); return send(res, 200, p);
    }
    if (method === 'PATCH') {
      const b = await readBody(req);
      const p = db.products.find((x) => x.id === id);
      if (!p) return send(res, 404, { error: 'Mahsulot topilmadi' });
      if ('available' in b) p.available = !!b.available;
      if ('popular' in b) p.popular = !!b.popular;
      save(); return send(res, 200, p);
    }
    if (method === 'DELETE') {
      db.products = db.products.filter((x) => x.id !== id); save(); return send(res, 200, { ok: true });
    }
  }

  // Kategoriyalar
  if (resource === 'categories') {
    if (method === 'POST' || method === 'PUT') {
      const b = await readBody(req);
      const data = { name: i18n(b.name, 60), image: cleanImage(b.image), order: Number(b.order) || 0 };
      if (!data.name.uz) return send(res, 400, { error: 'Kategoriya nomi kerak' });
      if (method === 'POST') {
        const c = { id: uid('c'), ...data, order: data.order || db.categories.length + 1 };
        db.categories.push(c); save(); return send(res, 201, c);
      }
      const c = db.categories.find((x) => x.id === id);
      if (!c) return send(res, 404, { error: 'Kategoriya topilmadi' });
      Object.assign(c, data); save(); return send(res, 200, c);
    }
    if (method === 'DELETE') {
      if (db.products.some((p) => p.categoryId === id)) {
        return send(res, 400, { error: "Bu kategoriyada mahsulotlar bor. Avval ularni o'chiring yoki ko'chiring." });
      }
      db.categories = db.categories.filter((x) => x.id !== id); save(); return send(res, 200, { ok: true });
    }
  }

  // Buyurtmalar
  // Chaqiruvlar
  if (resource === 'calls') {
    db.calls = db.calls || [];
    if (method === 'GET') return send(res, 200, db.calls.filter((c) => c.status === 'open' || Date.now() - c.createdAt < 864e5).slice(0, 100));
    if (method === 'PATCH' && id) {
      const c = db.calls.find((x) => x.id === id);
      if (!c) return send(res, 404, { error: 'Topilmadi' });
      c.status = 'done'; c.doneAt = Date.now(); save();
      return send(res, 200, c);
    }
  }

  if (resource === 'orders' && id) {
    if (method === 'PATCH') {
      const b = await readBody(req);
      const o = db.orders.find((x) => x.id === id);
      if (!o) return send(res, 404, { error: 'Buyurtma topilmadi' });
      if (!['new', 'cooking', 'ready', 'cancelled'].includes(b.status)) return send(res, 400, { error: "Noto'g'ri holat" });
      o.status = b.status; o.updatedAt = Date.now(); save(); return send(res, 200, o);
    }
    if (method === 'DELETE') {
      db.orders = db.orders.filter((x) => x.id !== id); save(); return send(res, 200, { ok: true });
    }
  }

  // Sozlamalar
  if (resource === 'settings' && method === 'PUT') {
    const b = await readBody(req);
    const s = db.settings;
    s.name = str(b.name, 60) || s.name;
    s.tagline = str(b.tagline, 60);
    s.about = i18n(b.about, 500);
    s.established = str(b.established, 10);
    s.currency = str(b.currency, 10) || "so'm";
    s.phone = str(b.phone, 30); s.address = str(b.address, 120); s.hours = str(b.hours, 40);
    if ('callsEnabled' in b) s.callsEnabled = !!b.callsEnabled;
    s.tables = Math.min(200, Math.max(1, parseInt(b.tables, 10) || s.tables || 12));
    save(); return send(res, 200, s);
  }
  if (resource === 'password' && method === 'PUT') {
    const b = await readBody(req);
    if (!checkPassword(b.current, db.admin.password)) return send(res, 400, { error: "Joriy parol noto'g'ri" });
    if (String(b.next || '').length < 6) return send(res, 400, { error: "Yangi parol kamida 6 belgi bo'lsin" });
    if (str(b.username, 40)) db.admin.username = str(b.username, 40);
    db.admin.password = hashPassword(b.next); save();
    return send(res, 200, { ok: true });
  }

  return send(res, 404, { error: 'Topilmadi' });
}

// ---------- Server ----------
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET') return send(res, 405, { error: 'Ruxsat yo‘q' });
    const index = path.join(PUBLIC_DIR, 'index.html');
    if (!fs.existsSync(index)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end('<h2 style="font-family:sans-serif">Avval <code>npm run build</code> qiling yoki <code>npm run dev</code> bilan ishlating (http://localhost:5173)</h2>');
    }
    const p = url.pathname.replace(/\/+$/, '') || '/';
    const file = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(p)));
    if (!file.startsWith(PUBLIC_DIR)) return send(res, 403, { error: 'Taqiqlangan' });
    // fayl bo'lsa — o'zini, aks holda React ilovasini (/, /login, /admin ...)
    if (p !== '/' && fs.existsSync(file) && fs.statSync(file).isFile()) return serveFile(res, file);
    return serveFile(res, index);
  } catch (err) {
    console.error(err);
    send(res, err.status || 500, { error: err.status ? err.message : 'Server xatosi' });
  }
}).listen(PORT, () => {
  console.log(`Menyu:  http://localhost:${PORT}/?stol=1`);
  console.log(`Admin:  http://localhost:${PORT}/login`);
});
