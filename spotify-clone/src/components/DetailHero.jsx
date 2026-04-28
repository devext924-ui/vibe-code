import { coverStyle } from '../utils/covers.js';

export default function DetailHero({
  eyebrow,
  title,
  description,
  meta,
  item,
  imageClassName = '',
  children,
}) {
  return (
    <section className="detail-hero">
      <div className="detail-hero__art">
        <div
          className={`detail-hero__image${imageClassName ? ` ${imageClassName}` : ''}`}
          style={coverStyle(item)}
        />
      </div>
      <div className="detail-hero__copy">
        {eyebrow && <div className="page-kicker">{eyebrow}</div>}
        <h1 className="detail-hero__title">{title}</h1>
        {children}
        {description && <p className="detail-hero__description">{description}</p>}
        {meta && <div className="detail-hero__meta">{meta}</div>}
      </div>
    </section>
  );
}
