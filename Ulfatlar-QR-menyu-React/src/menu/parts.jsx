// Kichik qayta ishlatiladigan bo'laklar: mahsulot kartasi, miqdor tugmasi, bo'sh holat
import { Img } from '../shared/brand.jsx';
import { Icon } from '../shared/icons.jsx';
import { useMenu } from './MenuContext.jsx';
import { openProduct } from './sheets.jsx';

export function Empty({ icon, title, sub }) {
  return <div className="empty"><Icon name={icon} /><b>{title}</b>{sub || ''}</div>;
}

export function Qty({ id, compact }) {
  const { cart, setQty, t } = useMenu();
  const q = cart[id] || 0;
  if (!q) {
    return (
      <button className="add-btn" type="button" aria-label={t('add')} onClick={() => setQty(id, 1)}>
        <Icon name="plus" />{!compact && <span>{t('add')}</span>}
      </button>
    );
  }
  return (
    <div className="stepper">
      <button type="button" aria-label="-" onClick={() => setQty(id, q - 1)}><Icon name="minus" /></button>
      <b>{q}</b>
      <button className="plus" type="button" aria-label="+" onClick={() => setQty(id, q + 1)}><Icon name="plus" /></button>
    </div>
  );
}

export function HitBadge() {
  const { t } = useMenu();
  return <span className="badge-pop"><Icon name="fire" size={11} /> {t('hits')}</span>;
}

export function ProdCard({ p }) {
  const ctx = useMenu();
  const { L, money } = ctx;
  const open = () => openProduct(ctx, p.id);
  return (
    <article className="prod">
      <div className="prod-img" onClick={open}>
        <Img src={p.image} alt={L(p.name)} letter={L(p.name).charAt(0)} />
        {p.popular && <HitBadge />}
      </div>
      <div className="prod-body">
        <div className="prod-name" onClick={open}>{L(p.name)}</div>
        {L(p.desc) && <div className="prod-desc">{L(p.desc)}</div>}
        {p.weight && <div className="prod-weight">{p.weight}</div>}
        <div className="prod-foot"><span className="price">{money(p.price)}</span><Qty id={p.id} /></div>
      </div>
    </article>
  );
}

export function PopCard({ p }) {
  const ctx = useMenu();
  const { L, money } = ctx;
  const open = () => openProduct(ctx, p.id);
  return (
    <article className="pop">
      <div className="prod-img" onClick={open}>
        <Img src={p.image} alt={L(p.name)} letter={L(p.name).charAt(0)} /><HitBadge />
      </div>
      <div className="pop-body">
        <div className="prod-name" onClick={open}>{L(p.name)}</div>
        <div className="prod-foot"><span className="price">{money(p.price)}</span><Qty id={p.id} compact /></div>
      </div>
    </article>
  );
}
