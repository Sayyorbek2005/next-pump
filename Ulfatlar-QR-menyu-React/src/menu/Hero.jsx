// Bosh sahifadagi cheksiz aylanadigan karusel:
// markazdagi rasm katta, ikki yonida qo'shni rasmlardan bo'lak ko'rinib turadi.
import { useEffect, useRef } from 'react';
import { Img } from '../shared/brand.jsx';
import { Icon } from '../shared/icons.jsx';
import { useMenu } from './MenuContext.jsx';

export default function Hero() {
  const { data, L } = useMenu();
  const { settings: s, categories, banners } = data;
  const trackRef = useRef(null);
  const dotsRef = useRef(null);
  const api = useRef({});
  const n = banners.length;

  const slide = (b, i, clone) => {
    const c = categories[i % Math.max(categories.length, 1)];
    return (
      <div key={`${clone || ''}${i}`} className="hero-slide" aria-hidden={clone ? 'true' : undefined}>
        <Img src={b} alt={s.name} letter={s.name?.[0] || ''} />
        {c && <div className="hero-cap"><small>{s.name}</small><b>{L(c.name)}</b></div>}
      </div>
    );
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const slides = [...track.children];
    const dots = [...dotsRef.current.children];
    let idx = n > 1 ? 1 : 0, timer, endT;
    const posOf = (i) => slides[i].offsetLeft - (track.clientWidth - slides[i].clientWidth) / 2;
    const paint = () => {
      slides.forEach((el, i) => el.classList.toggle('on', i === idx));
      const r = n > 1 ? (idx - 1 + n) % n : 0;
      dots.forEach((d, i) => d.classList.toggle('on', i === r));
    };
    const jump = (i) => {
      // nusxadan haqiqiy slaydga sezdirmasdan o'tish
      track.classList.add('no-anim');
      track.style.scrollSnapType = 'none';
      track.scrollLeft = posOf(i);
      idx = i; paint();
      requestAnimationFrame(() => { track.style.scrollSnapType = ''; track.classList.remove('no-anim'); });
    };
    const go = (i) => track.scrollTo({ left: posOf(Math.max(0, Math.min(slides.length - 1, i))), behavior: 'smooth' });
    const mark = () => {
      const center = track.scrollLeft + track.clientWidth / 2;
      let best = 0, bd = Infinity;
      slides.forEach((el, i) => { const d = Math.abs(el.offsetLeft + el.clientWidth / 2 - center); if (d < bd) { bd = d; best = i; } });
      if (best !== idx) { idx = best; paint(); }
    };
    const onScroll = () => {
      requestAnimationFrame(mark);
      clearTimeout(endT);
      endT = setTimeout(() => { if (n > 1 && idx === 0) jump(n); else if (n > 1 && idx === n + 1) jump(1); }, 140);
    };
    const stop = () => clearInterval(timer);
    const restart = () => { stop(); timer = setInterval(() => go(idx + 1), 4500); };
    const onResize = () => jump(idx);
    api.current = {
      prev: () => { go(idx - 1); restart(); },
      next: () => { go(idx + 1); restart(); },
      dot: (i) => { go(n > 1 ? i + 1 : i); restart(); },
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    track.addEventListener('pointerdown', stop);
    window.addEventListener('resize', onResize, { passive: true });
    requestAnimationFrame(() => jump(idx));
    restart();
    return () => {
      stop(); clearTimeout(endT);
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('pointerdown', stop);
      window.removeEventListener('resize', onResize);
    };
  }, [n, banners]);

  if (!n) return null;
  return (
    <section className="hero">
      <div className="hero-track" ref={trackRef}>
        {n > 1 && slide(banners[n - 1], n - 1, 'h')}
        {banners.map((b, i) => slide(b, i))}
        {n > 1 && slide(banners[0], 0, 't')}
      </div>
      <button className="hero-nav prev" type="button" aria-label="prev" onClick={() => api.current.prev?.()}><Icon name="left" /></button>
      <button className="hero-nav next" type="button" aria-label="next" onClick={() => api.current.next?.()}><Icon name="right" /></button>
      <div className="dots" ref={dotsRef}>
        {banners.map((_, i) => <i key={i} className={i === 0 ? 'on' : ''} onClick={() => api.current.dot?.(i)} />)}
      </div>
    </section>
  );
}
