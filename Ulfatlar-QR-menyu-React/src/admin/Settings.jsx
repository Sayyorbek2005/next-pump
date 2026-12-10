// Sozlamalar: restoran ma'lumotlari, mijoz menyusi xizmatlari, login va parol
import { useState } from 'react';
import { Icon } from '../shared/icons.jsx';
import { useAdmin } from './AdminContext.jsx';
import { CallsSwitch } from './Orders.jsx';
import { LangTabs } from './ui.jsx';

const FIELDS = [
  ['name', 'Restoran nomi', 60, '', true],
  ['tagline', "Qo'shimcha yozuv", 60, 'Restaurant'],
  ['established', 'Tashkil topgan yil', 10, '2010'],
  ['currency', 'Valyuta', 10],
  ['phone', 'Telefon', 30],
  ['hours', 'Ish vaqti', 40],
];

export default function Settings() {
  const { data, api, patch, toast } = useAdmin();
  const [s, setS] = useState(() => ({ ...data.settings, about: data.settings.about || {} }));
  const [pw, setPw] = useState({ username: data.username, current: '', next: '' });
  const set = (k) => (e) => setS((x) => ({ ...x, [k]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    try {
      // yoqib-o'chirish holatini boshqa joydan o'zgartirgan bo'lishi mumkin — joriy qiymatni saqlaymiz
      const settings = await api('/api/admin/settings', { method: 'PUT', body: { ...s, callsEnabled: data.settings.callsEnabled, tables: data.settings.tables } });
      patch(() => ({ settings })); toast('Sozlamalar saqlandi');
    } catch (ex) { toast(ex.message, 'err'); }
  };
  const savePw = async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/password', { method: 'PUT', body: pw });
      patch((d) => ({ username: pw.username || d.username }));
      setPw((x) => ({ ...x, current: '', next: '' })); toast('Parol yangilandi');
    } catch (ex) { toast(ex.message, 'err'); }
  };

  return (
    <div className="settings-grid">
      <form className="panel" onSubmit={save}>
        <h3>Restoran ma'lumotlari</h3><p className="muted">Bu ma'lumotlar mijoz menyusida ko'rinadi</p>
        <div className="f-grid">
          {FIELDS.map(([k, label, max, ph, req]) => (
            <label className="fld" key={k}><span>{label}{req && <> <em>*</em></>}</span>
              <input maxLength={max} required={req} placeholder={ph} value={s[k] || ''} onChange={set(k)} />
            </label>
          ))}
          <label className="fld full"><span>Manzil</span><input maxLength={120} value={s.address || ''} onChange={set('address')} /></label>
          <div className="fld full"><span>Restoran haqida</span>
            <LangTabs value={s} onChange={(v) => setS((x) => ({ ...x, about: v.about }))} fields={[{ key: 'about', label: '', type: 'textarea' }]} />
          </div>
        </div>
        <div className="form-actions"><button className="btn btn-primary" type="submit"><Icon name="check" />Saqlash</button></div>
      </form>

      <div className="panel svc-panel">
        <h3>Mijoz menyusi</h3><p className="muted">Menyudagi qo'shimcha xizmatlarni yoqing yoki o'chiring</p>
        <div className="svc-row">
          <div className="svc-ic"><Icon name="bell" /></div>
          <div className="svc-txt"><b>Ofitsiantni chaqirish</b><small>Mijoz menyusidagi "Ofitsiant" tugmasi: ofitsiant chaqirish va hisob so'rash</small></div>
          <CallsSwitch big />
        </div>
      </div>

      <form className="panel" onSubmit={savePw} autoComplete="off">
        <h3>Login va parol</h3><p className="muted">Xavfsizlik uchun standart parolni albatta almashtiring</p>
        <div className="f-grid" style={{ gridTemplateColumns: '1fr' }}>
          <label className="fld"><span>Login</span><input maxLength={40} autoComplete="username" value={pw.username} onChange={(e) => setPw((x) => ({ ...x, username: e.target.value }))} /></label>
          <label className="fld"><span>Joriy parol <em>*</em></span><input type="password" required autoComplete="current-password" value={pw.current} onChange={(e) => setPw((x) => ({ ...x, current: e.target.value }))} /></label>
          <label className="fld"><span>Yangi parol <em>*</em></span><input type="password" minLength={6} required autoComplete="new-password" value={pw.next} onChange={(e) => setPw((x) => ({ ...x, next: e.target.value }))} /></label>
        </div>
        <div className="form-actions"><button className="btn btn-primary" type="submit"><Icon name="check" />Parolni yangilash</button></div>
      </form>
    </div>
  );
}
