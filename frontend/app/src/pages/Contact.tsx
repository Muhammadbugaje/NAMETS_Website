import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import EmptyState from '../components/EmptyState'
import { useCachedData } from '../lib/cache'
import { apiContact, ContactPayload } from '../lib/api'
import '../styles/Contact.css'

const SOCIAL_ICONS: Record<string, string> = {
  facebook: 'fab fa-facebook-f',
  twitter: 'fab fa-twitter',
  instagram: 'fab fa-instagram',
  tiktok: 'fab fa-tiktok',
  youtube: 'fab fa-youtube',
  linkedin: 'fab fa-linkedin-in',
  github: 'fab fa-github',
  whatsapp: 'fab fa-whatsapp',
  telegram: 'fab fa-telegram-plane',
}

function waLink(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '')
  const intl = digits.startsWith('0') ? `234${digits.slice(1)}` : digits
  return `https://wa.me/${intl}`
}

export default function Contact() {
  const { data, error } = useCachedData<ContactPayload>('contact', apiContact)
  const mosque = data?.mosque
  return (<>
    <div className="contact-page">
      <PageHero badge="Get in Touch" title="Contact NAMETS"
                subtitle="All our phone numbers, email addresses and social media accounts in one place." />
      {error && <p className="text-danger">{error}</p>}
      {!data ? <p>Loading…</p> : (<>
        <div className="contact-grid">
          <section className="glass-card card-reveal">
            <div className="card-body">
              <h2 className="contact-card-title"><i className="fas fa-envelope"></i> Email Us</h2>
              {data.general_emails.map((e) => (
                <p key={e} className="contact-row">
                  <a href={`mailto:${e}`}>{e}</a>
                </p>
              ))}
              <p className="card-desc">We reply to general enquiries, sponsorships and corrections here.</p>
              {data.general_emails[0] && (
                <a className="btn btn-primary btn-sm" href={`mailto:${data.general_emails[0]}`}>Send an Email</a>
              )}
            </div>
          </section>

          <section className="glass-card card-reveal">
            <div className="card-body">
              <h2 className="contact-card-title"><i className="fas fa-phone"></i> Call / WhatsApp</h2>
              {data.phones.length ? data.phones.map((ph) => (
                <p key={ph.id} className="contact-row">
                  <strong>{ph.label}:</strong>{' '}
                  <a href={`tel:${ph.phone_number.replace(/\s+/g, '')}`}>{ph.phone_number}</a>
                  {' · '}
                  <a href={waLink(ph.phone_number)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${ph.label}`}>
                    <i className="fab fa-whatsapp"></i> WhatsApp
                  </a>
                </p>
              )) : <p className="card-desc">Phone numbers will be listed here once published by the association.</p>}
              {mosque?.contact_phone && (
                <p className="contact-row">
                  <strong>Mosque Office:</strong>{' '}
                  <a href={`tel:${mosque.contact_phone.replace(/\s+/g, '')}`}>{mosque.contact_phone}</a>
                </p>
              )}
            </div>
          </section>

          <section className="glass-card card-reveal">
            <div className="card-body">
              <h2 className="contact-card-title"><i className="fas fa-mosque"></i> Mosque &amp; Visit</h2>
              {mosque?.location && <p className="contact-row"><i className="fas fa-map-marker-alt"></i> {mosque.location}</p>}
              {mosque?.imam_name && (
                <p className="contact-row">
                  <strong>Imam:</strong> {mosque.imam_name}
                  {mosque.imam_phone && <> · <a href={`tel:${mosque.imam_phone.replace(/\s+/g, '')}`}>{mosque.imam_phone}</a></>}
                  {mosque.imam_email && <> · <a href={`mailto:${mosque.imam_email}`}>{mosque.imam_email}</a></>}
                </p>
              )}
              {mosque?.chairman_name && (
                <p className="contact-row">
                  <strong>Masjid Chairman:</strong> {mosque.chairman_name}
                  {mosque.chairman_phone && <> · <a href={`tel:${mosque.chairman_phone.replace(/\s+/g, '')}`}>{mosque.chairman_phone}</a></>}
                  {mosque.chairman_email && <> · <a href={`mailto:${mosque.chairman_email}`}>{mosque.chairman_email}</a></>}
                </p>
              )}
              {mosque?.contact_email && (
                <p className="contact-row"><strong>Mosque Office Email:</strong> <a href={`mailto:${mosque.contact_email}`}>{mosque.contact_email}</a></p>
              )}
              {!mosque?.location && !mosque?.imam_name && !mosque?.chairman_name && (
                <p className="card-desc">Faculty of Engineering, Main Campus, Ahmadu Bello University, Zaria.</p>
              )}
              <div className="btn-row" style={{ marginTop: 10 }}>
                <Link to="/mosque" className="btn btn-secondary btn-sm">Mosque Info &amp; Rules</Link>
                <Link to="/prayer-times" className="btn btn-secondary btn-sm">Prayer Times</Link>
              </div>
            </div>
          </section>

          <section className="glass-card card-reveal">
            <div className="card-body">
              <h2 className="contact-card-title"><i className="fas fa-share-alt"></i> Social Media</h2>
              {data.socials.length ? (
                <div className="contact-socials">
                  {data.socials.map((s) => (
                    <a key={s.id} className="contact-social" href={s.url} target="_blank" rel="noreferrer">
                      <span className={`contact-social-icon ${s.platform}`} aria-hidden="true">
                        <i className={SOCIAL_ICONS[s.platform] || 'fas fa-link'}></i>
                      </span>
                      <span>{s.label}</span>
                      <i className="fas fa-external-link-alt contact-social-ext"></i>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="card-desc">Our official social media accounts will be listed here once set in the dashboard.</p>
              )}
            </div>
          </section>
        </div>

        <EmptyState icon="✉️" title="Something else?"
                    message="For questions about faith and campus life, ask the community — or use the guide to find your way around quickly." >
          <span className="btn-row" style={{ justifyContent: 'center' }}>
            <Link to="/questions" className="btn btn-primary btn-sm">Q&amp;A</Link>
            <Link to="/guide" className="btn btn-secondary btn-sm">Student Guide</Link>
          </span>
        </EmptyState>
      </>)}
    </div>
  </>)
}
