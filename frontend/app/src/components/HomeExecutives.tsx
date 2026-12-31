import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n'

export interface HomeExecutive { id: number; name: string; role: string; slug: string; photo: string }

/** Six portraits from the newest session, each linking to that person's page. */
export default function HomeExecutives({ people, session }: { people: HomeExecutive[]; session: string }) {
  const { t } = useI18n()
  return (
    <section className="home-block hx" aria-labelledby="home-execs-title">
      <header className="hx-head">
        <h2 id="home-execs-title">{t('Our Executives')}</h2>
        <p>{session ? `${t('Serving NAMETS in the session')} ${session}` : t('The people serving NAMETS now')}</p>
      </header>
      <ul className="hx-row">
        {people.map((x) => (
          <li key={x.id}>
            <Link to={`/executives/${x.slug}`} className="hx-card">
              <span className="hx-frame">
                <span className="hx-arch">
                  {x.photo
                    ? <img src={x.photo} alt="" width={420} height={560} loading="lazy" decoding="async"
                           onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
                    : <span className="hx-initial" aria-hidden="true">{x.name.charAt(0)}</span>}
                </span>
              </span>
              <strong>{x.name}</strong>
              <small>{x.role}</small>
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/executives" className="hx-all">{t('See all executives')}</Link>
    </section>
  )
}
