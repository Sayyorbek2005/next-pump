// Mahsulotlar va kategoriyalar: ro'yxat, qo'shish, tahrirlash, o'chirish
import { useState } from 'react';
import { Icon } from '../shared/icons.jsx';
import { useAdmin } from './AdminContext.jsx';
import { Empty, LangTabs, Switch, Uploader } from './ui.jsx';

const fmtPrice = (d) => (d ? Number(d).toLocaleString('ru-RU') : '');

// ---------- Mahsulot formasi ----------
function ProductForm({ p, defaultCat }) {
  const { data, api, patch, toast, closeModal } = useAdmin();
  const isNew = !p;
  const [f, setF] = useState(() => ({
    name: p?.name || {}, desc: p?.desc || {},
    categoryId: p?.categoryId || defaultCat || data.categories[0]?.id,
    price: p?.price ? String(p.price) : '', weight: p?.weight || '',
    available: p ? p.available : true, popular: p ? p.popular : false, image: p?.image || '',
  }));
  const [lang, setLang] = useState('uz');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...f, price: Number(f.price) };
    if (!(f.name.uz || '').trim()) { toast("O'zbekcha nomini kiriting", 'err'); setLang('uz'); return; }
    if (!body.price) { toast('Narxni kiriting', 'err'); return; }
    setBusy(true);
    try {
      const saved = await api(isNew ? '/api/admin/products' : `/api/admin/products/${p.id}`, { method: isNew ? 'POST' : 'PUT', body });
      patch((d) => ({ products: isNew ? [saved, ...d.products] : d.products.map((x) => (x.id === p.id ? saved : x)) }));
      closeModal(); toast(isNew ? "Mahsulot qo'shildi" : 'Saqlandi');
    } catch (ex) { toast(ex.message, 'err'); setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate>
      <LangTabs value={f} onChange={(v) => setF((x) => ({ ...x, name: v.name, desc: v.desc }))} active={lang} setActive={setLang}
        fields={[{ key: 'name', label: 'Nomi', required: true }, { key: 'desc', label: 'Tavsif', type: 'textarea' }]} />
      <div className="f-grid" style={{ marginTop: 12 }}>
        <label className="fld"><span>Kategoriya <em>*</em></span>
          <select value={f.categoryId} onChange={(e) => set('categoryId')(e.target.value)}>
            {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name.uz}</option>)}
          </select>
        </label>
        <label className="fld"><span>Narx <em>*</em></span>
          <div className="price-inp">
            <input inputMode="numeric" placeholder="0" value={fmtPrice(f.price)} onChange={(e) => set('price')(e.target.value.replace(/\D/g, '').slice(0, 12))} />
            <i>{data.settings.currency}</i>
          </div>
        </label>
        <label className="fld"><span>Hajm / og'irlik</span>
          <input maxLength={30} placeholder="300 g, 1 L, 1 six..." value={f.weight} onChange={(e) => set('weight')(e.target.value)} />
        </label>
        <div className="fld"><span>&nbsp;</span>
          <div className="switch-row">
            <Switch checked={f.available} onChange={set('available')}>Menyuda bor</Switch>
            <Switch checked={f.popular} onChange={set('popular')}>★ Xit</Switch>
          </div>
        </div>
        <div className="fld full"><span>Rasm</span><Uploader image={f.image} onChange={set('image')} /></div>
      </div>
      <div className="form-actions">
        <button className="btn btn-light" type="button" onClick={closeModal}>Bekor qilish</button>
        <button className="btn btn-primary" type="submit" disabled={busy}><Icon name="check" />{isNew ? "Qo'shish" : 'Saqlash'}</button>
      </div>
    </form>
  );
}

export function Products() {
  const { data, api, patch, toast, confirm, openModal, money } = useAdmin();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const { products, categories } = data;
  const catName = (id) => categories.find((c) => c.id === id)?.name.uz || '—';
  const s = q.trim().toLowerCase();
  const list = products.filter((p) => (!cat || p.categoryId === cat) && (!s || [p.name.uz, p.name.ru, p.name.en].some((x) => (x || '').toLowerCase().includes(s))));

  const form = (p) => {
    if (!categories.length) { toast("Avval kategoriya qo'shing", 'err'); window.location.hash = 'categories'; return; }
    openModal(p ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot', ProductForm, { p, defaultCat: cat });
  };
  const toggle = async (p, v) => {
    try {
      const r = await api(`/api/admin/products/${p.id}`, { method: 'PATCH', body: { available: v } });
      patch((d) => ({ products: d.products.map((x) => (x.id === p.id ? r : x)) }));
      toast(r.available ? 'Menyuga qaytarildi' : 'Menyudan yashirildi');
    } catch (ex) { toast(ex.message, 'err'); }
  };
  const del = (p) => confirm(`"${p.name.uz}" o'chirilsinmi? Bu amalni qaytarib bo'lmaydi.`, "O'chirish", async () => {
    try { await api(`/api/admin/products/${p.id}`, { method: 'DELETE' }); patch((d) => ({ products: d.products.filter((x) => x.id !== p.id) })); toast("Mahsulot o'chirildi"); }
    catch (ex) { toast(ex.message, 'err'); }
  });

  return (
    <>
      <div className="toolbar">
        <label className="search-box grow"><Icon name="search" /><input type="search" placeholder="Mahsulot qidirish..." value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <select className="select" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Barcha kategoriyalar</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name.uz}</option>)}
        </select>
        <button className="btn btn-primary" type="button" onClick={() => form()}><Icon name="plus" />Yangi mahsulot</button>
      </div>
      {list.length ? (
        <div className="table-card">
          <table className="ptable">
            <thead><tr><th>Mahsulot</th><th>Kategoriya</th><th>Narx</th><th>Menyuda</th><th /></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td className="c-prod"><div className="pcell">
                    <div className="pthumb">{p.name.uz.charAt(0)}{p.image && <img src={p.image} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} />}</div>
                    <div><b>{p.name.uz}</b><small>{p.popular && <><span className="star">★ Xit</span> · </>}{p.weight || p.name.ru || ''}</small></div>
                  </div></td>
                  <td className="c-cat"><span className="cat-tag">{catName(p.categoryId)}</span></td>
                  <td className="c-price"><span className="price-c">{money(p.price)}</span></td>
                  <td className="c-av">
                    <Switch checked={p.available} onChange={(v) => toggle(p, v)}><span className="muted" style={{ fontSize: 13 }}>{p.available ? 'Bor' : "Yo'q"}</span></Switch>
                  </td>
                  <td className="c-act"><div className="acts">
                    <button className="icon-b" type="button" title="Tahrirlash" onClick={() => form(p)}><Icon name="edit" /></button>
                    <button className="icon-b del" type="button" title="O'chirish" onClick={() => del(p)}><Icon name="trash" /></button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty icon="box" title="Mahsulot topilmadi" sub="Yangi mahsulot qo'shing yoki filtrni o'zgartiring" />}
    </>
  );
}

// ---------- Kategoriyalar ----------
function CategoryForm({ c }) {
  const { data, api, patch, toast, closeModal } = useAdmin();
  const isNew = !c;
  const [f, setF] = useState(() => ({ name: c?.name || {}, order: c ? Number(c.order) || 0 : data.categories.length + 1, image: c?.image || '' }));
  const submit = async (e) => {
    e.preventDefault();
    if (!(f.name.uz || '').trim()) { toast("O'zbekcha nomini kiriting", 'err'); return; }
    try {
      const saved = await api(isNew ? '/api/admin/categories' : `/api/admin/categories/${c.id}`, { method: isNew ? 'POST' : 'PUT', body: { ...f, order: Number(f.order) } });
      patch((d) => ({ categories: (isNew ? [...d.categories, saved] : d.categories.map((x) => (x.id === c.id ? saved : x))).sort((a, b) => a.order - b.order) }));
      closeModal(); toast(isNew ? "Kategoriya qo'shildi" : 'Saqlandi');
    } catch (ex) { toast(ex.message, 'err'); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <LangTabs value={f} onChange={(v) => setF((x) => ({ ...x, name: v.name }))} fields={[{ key: 'name', label: 'Nomi', required: true }]} />
      <div className="f-grid" style={{ marginTop: 12 }}>
        <label className="fld"><span>Tartib raqami</span><input type="number" min="0" value={f.order} onChange={(e) => setF((x) => ({ ...x, order: e.target.value }))} /></label>
        <div className="fld full"><span>Rasm</span><Uploader image={f.image} onChange={(v) => setF((x) => ({ ...x, image: v }))} /></div>
      </div>
      <div className="form-actions">
        <button className="btn btn-light" type="button" onClick={closeModal}>Bekor qilish</button>
        <button className="btn btn-primary" type="submit"><Icon name="check" />{isNew ? "Qo'shish" : 'Saqlash'}</button>
      </div>
    </form>
  );
}

export function Categories() {
  const { data, api, patch, toast, confirm, openModal } = useAdmin();
  const { categories, products } = data;
  const form = (c) => openModal(c ? 'Kategoriyani tahrirlash' : 'Yangi kategoriya', CategoryForm, { c }, true);
  const del = (c) => confirm(`"${c.name.uz}" kategoriyasi o'chirilsinmi?`, "O'chirish", async () => {
    try { await api(`/api/admin/categories/${c.id}`, { method: 'DELETE' }); patch((d) => ({ categories: d.categories.filter((x) => x.id !== c.id) })); toast("Kategoriya o'chirildi"); }
    catch (ex) { toast(ex.message, 'err'); }
  });
  return (
    <>
      <div className="toolbar">
        <div className="grow muted" style={{ fontWeight: 600 }}>{categories.length} ta kategoriya</div>
        <button className="btn btn-primary" type="button" onClick={() => form()}><Icon name="plus" />Yangi kategoriya</button>
      </div>
      {categories.length ? (
        <div className="cat-grid">
          {categories.map((c) => (
            <article className="ccard" key={c.id}>
              <div className="ccard-img">
                {c.name.uz.charAt(0)}
                {c.image && <img src={c.image} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} />}
                <em>{products.filter((p) => p.categoryId === c.id).length} ta</em><span>{c.name.uz}</span>
              </div>
              <div className="ccard-foot">
                <small>{[c.name.ru, c.name.en].filter(Boolean).join(' · ') || '—'}</small>
                <button className="icon-b" type="button" title="Tahrirlash" onClick={() => form(c)}><Icon name="edit" /></button>
                <button className="icon-b del" type="button" title="O'chirish" onClick={() => del(c)}><Icon name="trash" /></button>
              </div>
            </article>
          ))}
        </div>
      ) : <Empty icon="box" title="Kategoriya yo'q" sub="Birinchi kategoriyani qo'shing" />}
    </>
  );
}
