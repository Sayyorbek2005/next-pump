// Mijoz tomoni uchun API so'rovlari
export async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Xatolik'), { disabled: !!data.disabled });
  return data;
}

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const store = {
  get cart() { return read('qr_cart', {}); },
  set cart(v) { localStorage.setItem('qr_cart', JSON.stringify(v)); },
  get orders() { return read('qr_orders', []); },
  set orders(v) { localStorage.setItem('qr_orders', JSON.stringify(v.slice(0, 20))); },
};

// QR'dagi ?stol=7 — stol raqami
const params = new URLSearchParams(window.location.search);
export const urlTable = (params.get('stol') || params.get('table') || '').replace(/[^\w-]/g, '').slice(0, 10);
if (urlTable) localStorage.setItem('qr_table', urlTable);
