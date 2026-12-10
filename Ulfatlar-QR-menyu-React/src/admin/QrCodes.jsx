// QR kodlar: istalgan QR yasash va har bir stol uchun tayyor QR kartalar
import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Icon } from '../shared/icons.jsx';
import { useAdmin } from './AdminContext.jsx';

const QR_COLORS = { green: '#18301a', black: '#111111', gold: '#7a5a1c' };
const menuUrl = (n) => `${window.location.origin}/?stol=${encodeURIComponent(n)}`;

function makeQr(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  return q;
}
function QrSvg({ text, color = QR_COLORS.green }) {
  const html = useMemo(() => makeQr(text).createSvgTag({ cellSize: 6, margin: 2, scalable: true }).replace(/fill="black"/g, `fill="${color}"`), [text, color]);
  return <div className="qimg" dangerouslySetInnerHTML={{ __html: html }} />;
}

// Brendli QR kartani PNG qilib yuklab olish
function downloadQr(settings, text, title, color = QR_COLORS.green) {
  const q = makeQr(text);
  const s = settings, W = 900, H = 1180, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#b48a3c'; g.lineWidth = 3; g.strokeRect(28, 28, W - 56, H - 56);
  g.textAlign = 'center';
  g.fillStyle = '#3f7322'; g.font = '700 76px "Cormorant Garamond", Georgia, serif';
  g.fillText(String(s.name || '').toUpperCase(), W / 2, 150);
  g.fillStyle = '#b48a3c'; g.font = '800 26px Manrope, sans-serif';
  g.fillText(String(s.tagline || 'Restaurant').toUpperCase().split('').join(' '), W / 2, 200);
  const n = q.getModuleCount(), size = 620, x0 = (W - size) / 2, y0 = 250, cell = size / (n + 4);
  g.fillStyle = '#ffffff'; g.fillRect(x0, y0, size, size);
  g.fillStyle = color;
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
    if (q.isDark(r, k)) g.fillRect(Math.floor(x0 + (k + 2) * cell), Math.floor(y0 + (r + 2) * cell), Math.ceil(cell), Math.ceil(cell));
  }
  g.fillStyle = '#18301a'; g.font = '800 64px Manrope, sans-serif';
  g.fillText(title, W / 2, 1000);
  g.fillStyle = '#6d7568'; g.font = '600 30px Manrope, sans-serif';
  g.fillText('Skanerlang va buyurtma bering', W / 2, 1060);
  const a = document.createElement('a');
  a.download = `qr-${title.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'kod'}.png`;
  a.href = c.toDataURL('image/png'); a.click();
}

export default function QrCodes() {
  const { data, api, patch, toast } = useAdmin();
  const st = data.settings;
  const n = st.tables || 12;
  const [gen, setGen] = useState({ mode: 'table', table: '', url: '', title: '', color: 'green' });
  const [count, setCount] = useState(n);
  const g = (k) => (e) => setGen((x) => ({ ...x, [k]: e.target ? e.target.value : e }));

  let target = null;
  if (gen.mode === 'table') {
    const t = gen.table.trim().replace(/[^\w-]/g, '').slice(0, 10);
    if (t) target = { text: menuUrl(t), title: `Stol № ${t}` };
  } else {
    const u = gen.url.trim();
    if (/^https?:\/\/\S+$/i.test(u)) target = { text: u, title: gen.title.trim() || st.name };
  }

  const saveCount = async () => {
    const v = Math.min(200, Math.max(1, parseInt(count, 10) || 1));
    try { const settings = await api('/api/admin/settings', { method: 'PUT', body: { ...st, tables: v } }); patch(() => ({ settings })); setCount(v); toast('Saqlandi'); }
    catch (ex) { toast(ex.message, 'err'); }
  };

  return (
    <>
      <section className="qr-maker panel">
        <div className="qm-form">
          <h3>QR kod yasash</h3>
          <p className="muted">Yangi stol, VIP xona yoki istalgan havola uchun QR kod yarating va rasm (PNG) qilib yuklab oling</p>
          <div className="seg" style={{ marginBottom: 14, width: 'max-content' }}>
            <button type="button" className={gen.mode === 'table' ? 'on' : ''} onClick={() => g('mode')('table')}>Stol uchun</button>
            <button type="button" className={gen.mode === 'url' ? 'on' : ''} onClick={() => g('mode')('url')}>Boshqa havola</button>
          </div>
          <div className="f-grid" style={{ gridTemplateColumns: '1fr' }}>
            {gen.mode === 'table' ? (
              <label className="fld"><span>Stol raqami yoki nomi</span><input maxLength={10} placeholder="Masalan: 13, VIP-1, Terrasa-2" value={gen.table} onChange={g('table')} /></label>
            ) : (
              <>
                <label className="fld"><span>Havola (URL)</span><input placeholder="https://instagram.com/..." value={gen.url} onChange={g('url')} /></label>
                <label className="fld"><span>QR ostidagi yozuv</span><input maxLength={24} placeholder="Instagram" value={gen.title} onChange={g('title')} /></label>
              </>
            )}
            <div className="fld"><span>QR rangi</span>
              <div className="qm-colors">
                {Object.entries(QR_COLORS).map(([k, v]) => (
                  <button key={k} type="button" className={gen.color === k ? 'on' : ''} style={{ '--c': v }} aria-label={k} onClick={() => g('color')(k)} />
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="qm-preview">
          <div className="qcard big">
            <div className="qbrand">{st.name}</div>
            <div className="qsub">{st.tagline || 'Restaurant'}</div>
            {target ? <QrSvg text={target.text} color={QR_COLORS[gen.color]} /> : (
              <div className="qimg"><div className="qm-empty"><Icon name="link" /><span>{gen.mode === 'table' ? 'Stol raqamini kiriting' : "To'g'ri havola kiriting (https://...)"}</span></div></div>
            )}
            <div className="qtable">{target ? target.title : '—'}</div>
            <div className="qhint">Skanerlang va buyurtma bering</div>
          </div>
          <div className="qm-acts">
            <button className="btn btn-primary" type="button" disabled={!target}
              onClick={() => { downloadQr(st, target.text, target.title, QR_COLORS[gen.color]); toast('QR kod yuklab olindi'); }}>
              <Icon name="download" />Yuklab olish
            </button>
            {target && <a className="btn btn-light" href={target.text} target="_blank" rel="noopener noreferrer"><Icon name="link" />Ochish</a>}
          </div>
        </div>
      </section>

      <div className="toolbar" style={{ marginTop: 24 }}>
        <div className="grow"><h3 style={{ margin: 0, fontSize: 17 }}>Stollar QR kodlari</h3><small className="muted" style={{ fontWeight: 600 }}>Har bir stol uchun tayyor QR — yuklab oling va stolga qo'ying</small></div>
        <label className="fld" style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ margin: 0, whiteSpace: 'nowrap' }}>Stollar soni</span>
          <input type="number" min="1" max="200" value={count} onChange={(e) => setCount(e.target.value)} style={{ width: 90, minHeight: 42 }} />
        </label>
        <button className="btn btn-light" type="button" onClick={saveCount}>Saqlash</button>
      </div>
      <div className="qr-grid">
        {Array.from({ length: n }, (_, i) => i + 1).map((t) => (
          <div className="qcard" key={t}>
            <div className="qbrand">{st.name}</div>
            <div className="qsub">{st.tagline || 'Restaurant'}</div>
            <QrSvg text={menuUrl(t)} />
            <div className="qtable">Stol № {t}</div>
            <div className="qhint">Skanerlang va buyurtma bering</div>
            <div className="qacts">
              <button className="btn btn-soft" type="button" onClick={() => { downloadQr(st, menuUrl(t), `Stol № ${t}`); toast(`Stol ${t} QR kodi yuklab olindi`); }}><Icon name="download" />Yuklab olish</button>
              <a className="btn btn-light" href={menuUrl(t)} target="_blank" rel="noopener noreferrer"><Icon name="link" />Ochish</a>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
