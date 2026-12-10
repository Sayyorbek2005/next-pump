// Umumiy brend elementlari: gerb-logo, archa shoxi bezagi, narx formati
import { useId, useMemo } from 'react';

export function Crest({ letter = 'U', size = 96 }) {
  const id = useId().replace(/:/g, '');
  const l = String(letter || 'U').trim().charAt(0).toUpperCase() || 'U';
  const leaves = (side) =>
    Array.from({ length: 7 }, (_, i) => {
      const a = (side < 0 ? 150 : 30) + side * -i * 17;
      const rad = (a * Math.PI) / 180;
      const x = (60 + Math.cos(rad) * 46).toFixed(1);
      const y = (64 - Math.sin(rad) * 46 * 0.92).toFixed(1);
      const rot = (side < 0 ? -a + 60 : -a - 60).toFixed(0);
      return <ellipse key={`${side}${i}`} cx={x} cy={y} rx="9" ry="4.2" transform={`rotate(${rot} ${x} ${y})`} fill={`url(#${id}l)`} />;
    });
  return (
    <svg className="crest" width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="logo">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fae3a" /><stop offset="1" stopColor="#3f7322" /></linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8fbf45" /><stop offset="1" stopColor="#4a7f27" /></linearGradient>
      </defs>
      {leaves(-1)}{leaves(1)}
      <path d="M31 22h58v38c0 23-15 37-29 45C46 97 31 83 31 60z" fill={`url(#${id}s)`} />
      <path d="M36 27h48v33c0 19-12 31-24 38C48 91 36 79 36 60z" fill="none" stroke="#f3efe0" strokeOpacity=".75" strokeWidth="1.6" />
      <text x="60" y="76" textAnchor="middle" fontFamily="Cormorant Garamond, Georgia, serif" fontWeight="700" fontSize="44" fill="#f7f3e6">{l}</text>
    </svg>
  );
}

// Archa shoxi — 3-rasmdagi bezakka o'xshash
function branch(x0, y0, x1, y1, len, count, key) {
  const out = [<path key={`${key}p`} d={`M${x0} ${y0} Q ${(x0 + x1) / 2 + 8} ${(y0 + y1) / 2 - 6} ${x1} ${y1}`} stroke="#3b5a2c" strokeWidth="2" fill="none" />];
  const ang = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 1; i <= count; i++) {
    const t = i / (count + 1);
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    const L = len * (1 - t * 0.45);
    for (const sgn of [-1, 1]) {
      const a = ang + sgn * 0.95;
      const c = i % 3 === 0 ? '#5e8a3e' : i % 2 ? '#2f4f24' : '#46703a';
      out.push(<line key={`${key}${i}${sgn}`} x1={x.toFixed(1)} y1={y.toFixed(1)} x2={(x + Math.cos(a) * L).toFixed(1)} y2={(y + Math.sin(a) * L).toFixed(1)} stroke={c} strokeWidth="1.4" strokeLinecap="round" />);
    }
  }
  return out;
}
export function Pine({ className = '' }) {
  const lines = useMemo(() => [...branch(0, 10, 150, 120, 22, 26, 'a'), ...branch(30, 0, 120, 60, 16, 16, 'b'), ...branch(0, 70, 90, 170, 18, 18, 'c')], []);
  return <svg className={`pine ${className}`} viewBox="0 0 170 180" aria-hidden="true">{lines}</svg>;
}

export function money(v, cur = "so'm") {
  return `${Math.round(Number(v) || 0).toLocaleString('ru-RU').replace(/,/g, ' ')} ${cur}`;
}

// Rasm yuklanmasa — chiroyli zaxira (harf)
export function Img({ src, alt, letter }) {
  if (!src) return <div className="ph">{letter}</div>;
  return (
    <img src={src} alt={alt} loading="lazy"
      onError={(e) => { const ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = letter || ''; e.currentTarget.replaceWith(ph); }} />
  );
}
