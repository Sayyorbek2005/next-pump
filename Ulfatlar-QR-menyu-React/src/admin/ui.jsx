// Admin formalar uchun umumiy bo'laklar: 3 tilli maydonlar, rasm yuklagich, kalit (switch)
import { useRef, useState } from 'react';
import { Icon } from '../shared/icons.jsx';
import { useAdmin } from './AdminContext.jsx';

const LANGS = [['uz', "O'zbekcha"], ['ru', 'Русский'], ['en', 'English']];

// fields: [{ key, label, type, required }]; value: { name: {uz,ru,en}, ... }
export function LangTabs({ value, onChange, fields, active, setActive }) {
  const [own, setOwn] = useState('uz');
  const cur = active || own;
  const pick = setActive || setOwn;
  const set = (key, l, v) => onChange({ ...value, [key]: { ...(value[key] || {}), [l]: v } });
  return (
    <>
      <div className="ltabs">
        {LANGS.map(([l, n]) => <button key={l} type="button" className={cur === l ? 'on' : ''} onClick={() => pick(l)}>{n}</button>)}
      </div>
      <div className="lpane">
        {fields.map((f) => (
          <label className="fld" key={f.key + cur}>
            {f.label && <span>{f.label}{f.required && cur === 'uz' && <> <em>*</em></>}</span>}
            {f.type === 'textarea'
              ? <textarea rows={2} maxLength={300} value={value[f.key]?.[cur] || ''} onChange={(e) => set(f.key, cur, e.target.value)} />
              : <input maxLength={80} value={value[f.key]?.[cur] || ''} onChange={(e) => set(f.key, cur, e.target.value)} />}
          </label>
        ))}
      </div>
    </>
  );
}

function resizeImage(file, max) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function Uploader({ image, onChange }) {
  const { toast } = useAdmin();
  const file = useRef();
  const pick = () => file.current.click();
  return (
    <div className="uploader">
      <div className="up-prev" title="Rasm tanlash" onClick={pick}>{image ? <img src={image} alt="" /> : <Icon name="img" />}</div>
      <div className="up-side">
        <div className="btns">
          <button className="btn btn-soft" type="button" onClick={pick}><Icon name="download" />Rasm yuklash</button>
          {image && <button className="btn btn-light" type="button" onClick={() => onChange('')}><Icon name="x" />Olib tashlash</button>}
        </div>
        <label className="fld"><span>yoki rasm havolasi (URL)</span>
          <input placeholder="https://..." value={image && !image.startsWith('data:') ? image : ''} onChange={(e) => onChange(e.target.value.trim())} />
        </label>
        <input type="file" ref={file} accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files[0]; if (!f) return;
          try { onChange(await resizeImage(f, 900)); } catch { toast("Rasmni o'qib bo'lmadi", 'err'); }
          e.target.value = '';
        }} />
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, children, className = '', title, style }) {
  return (
    <label className={`switch ${className}`} title={title} style={style}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><i />
      {children}
    </label>
  );
}

export function Empty({ icon, title, sub }) {
  return <div className="empty"><Icon name={icon} /><b>{title}</b>{sub}</div>;
}
