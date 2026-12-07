export default function PageHero({ badge, title, subtitle }: {
  badge?: string; title: string; subtitle?: string
}) {
  return (
    <section className="page-hero card-reveal" data-bg="dark" style={{ backgroundColor: '#0F3D2E' }}>
      <img className="crest-watermark" src="/static/images/logo/namets-watermark.svg" alt="" aria-hidden="true" />
      <div className="page-hero-deco page-hero-deco-1" aria-hidden="true"></div>
      <div className="page-hero-deco page-hero-deco-2" aria-hidden="true"></div>
      {badge && <span className="page-hero-badge">{badge}</span>}
      <h1 className="page-hero-title">{title}</h1>
      {subtitle && <p className="page-hero-subtitle">{subtitle}</p>}
      <div className="page-hero-divider"></div>
    </section>
  )
}
