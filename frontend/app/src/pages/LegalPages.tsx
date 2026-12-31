import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import '../styles/LegalPages.css'

interface LegalSection {
  id: string
  title: string
  body: ReactNode
}

const UPDATED = '28 December 2026'

function LegalLayout({
  kind, badge, title, lead, intro, sections, other,
}: {
  kind: 'terms' | 'privacy'
  badge: string
  title: string
  lead: string
  intro: ReactNode
  sections: LegalSection[]
  other: { to: string; label: string; blurb: string }
}) {
  const [active, setActive] = useState(sections[0]?.id || '')
  const ids = useMemo(() => sections.map((s) => s.id), [sections])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-120px 0px -62% 0px', threshold: 0 },
    )
    for (const id of ids) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [ids])

  return (
    <div className={`legal-page legal-page--${kind}`}>
      <header className="legal-hero">
        <div className="legal-hero-bg" aria-hidden="true">
          <span className="legal-orb legal-orb-1" />
          <span className="legal-orb legal-orb-2" />
          <span className="legal-grid-pattern" />
        </div>
        <div className="legal-hero-inner">
          <nav className="legal-crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Legal</span>
            <span aria-hidden="true">/</span>
            <strong>{kind === 'terms' ? 'Terms of Service' : 'Privacy Policy'}</strong>
          </nav>
          <span className="legal-badge">
            <i className={`fas ${kind === 'terms' ? 'fa-scale-balanced' : 'fa-shield-halved'}`} aria-hidden="true" />
            {badge}
          </span>
          <h1>{title}</h1>
          <p className="legal-lead">{lead}</p>
          <div className="legal-hero-meta">
            <span><i className="far fa-calendar-check" aria-hidden="true" /> Last updated: {UPDATED}</span>
            <span><i className="fas fa-building-columns" aria-hidden="true" /> NAMETS · Ahmadu Bello University, Zaria</span>
          </div>
        </div>
      </header>

      <div className="legal-shell">
        <aside className="legal-toc" aria-label="On this page">
          <p className="legal-toc-title">On this page</p>
          <ol>
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className={active === s.id ? 'is-active' : undefined}
                   aria-current={active === s.id ? 'location' : undefined}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </aside>

        <article className="legal-doc">
          <details className="legal-toc-mobile">
            <summary>
              <span><i className="fas fa-list-ul" aria-hidden="true" /> On this page</span>
              <i className="fas fa-chevron-down" aria-hidden="true" />
            </summary>
            <ol>
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </details>

          <div className="legal-intro">{intro}</div>

          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="legal-section">
              <h2>
                <span className="legal-section-num">{String(i + 1).padStart(2, '0')}</span>
                <span>{s.title}</span>
              </h2>
              <div className="legal-section-body">{s.body}</div>
            </section>
          ))}

          <div className="legal-cross">
            <div>
              <span className="legal-cross-eyebrow">Related document</span>
              <h3>{other.label}</h3>
              <p>{other.blurb}</p>
            </div>
            <Link to={other.to} className="legal-cross-btn">
              Read {other.label} <i className="fas fa-arrow-right" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </div>
    </div>
  )
}

export function Terms() {
  const sections: LegalSection[] = useMemo(() => [
    {
      id: 'about',
      title: 'About NAMETS and These Terms',
      body: (
        <>
          <p>
            NAMETS — the <strong>National Association of Muslim Engineering and Technology Students</strong> —
            is a student association at Ahmadu Bello University, Zaria, Nigeria. These Terms of Service
            (“Terms”) govern your access to and use of the NAMETS website, member dashboard, Islam Center,
            learning tools, certificate and awards pages, and related services (together, the “Platform”).
          </p>
          <p>
            The Platform is operated by NAMETS through its elected and appointed officers, including its
            ICT team. Where these Terms refer to “NAMETS”, “we”, “us” or “our”, they mean the association
            acting through its authorised officers.
          </p>
        </>
      ),
    },
    {
      id: 'acceptance',
      title: 'Acceptance of These Terms',
      body: (
        <>
          <p>
            By opening, browsing or using the Platform — or by creating an account — you agree to be bound
            by these Terms and by our Privacy Policy. If you do not agree, you must not use the Platform.
          </p>
          <div className="legal-callout">
            <i className="fas fa-circle-info" aria-hidden="true" />
            <p>
              Creating an account requires you to confirm that you have read and accepted these Terms
              and the Privacy Policy. If you use the Platform on behalf of a group or society, you confirm
              that you are authorised to accept these Terms for that group.
            </p>
          </div>
        </>
      ),
    },
    {
      id: 'eligibility',
      title: 'Eligibility, Registration and Account Security',
      body: (
        <>
          <p>
            Accounts are intended for NAMETS members, students and staff of Ahmadu Bello University,
            invited alumni, tutors and members of the wider NAMETS community. By registering, you confirm
            that the information you provide is accurate, current and complete.
          </p>
          <ul>
            <li>You must keep your login credentials confidential and not share your account with anyone else.</li>
            <li>You are responsible for activity carried out through your account until you notify us of unauthorised use.</li>
            <li>Email verification may be required before certain features, reminders or applications become available.</li>
            <li>You must notify ICT Support promptly if you suspect your account or password has been compromised.</li>
          </ul>
          <p>
            NAMETS may decline, suspend or close an account that contains false information, belongs to an
            unauthorised user, or is used in breach of these Terms.
          </p>
        </>
      ),
    },
    {
      id: 'acceptable-use',
      title: 'Acceptable Use and Community Conduct',
      body: (
        <>
          <p>
            The Platform exists to support faith, scholarship, fellowship and service. You agree to use it
            respectfully and lawfully. You must not:
          </p>
          <ul>
            <li>upload, post, send or share unlawful, obscene, defamatory, harassing, hateful, fraudulent or harmful content;</li>
            <li>impersonate another person, officer, tutor, student or NAMETS itself, or misrepresent your affiliation;</li>
            <li>attempt to bypass authentication, access controls, rate limits, examination rules or other security measures;</li>
            <li>probe, scan, scrape, overload or disrupt the Platform, its servers or other users’ access;</li>
            <li>upload malware, malicious links or content that infringes anyone’s intellectual property or privacy rights;</li>
            <li>use other members’ contact details for unsolicited marketing or spam; or</li>
            <li>use automated tools to complete assessments, generate fraudulent results or obtain certificates dishonestly.</li>
          </ul>
          <p>
            NAMETS may remove content, restrict features or refer serious misconduct to the appropriate
            university or law-enforcement authorities where necessary.
          </p>
        </>
      ),
    },
    {
      id: 'islamic-content',
      title: 'Islamic Content and Religious Guidance',
      body: (
        <>
          <p>
            The Islam Center brings together Qur’anic text, translations, tafsir, hadith references,
            stories of the prophets, duas, study paths and other learning resources. We aim to attribute
            material to its sources and distinguish Qur’anic text, hadith and scholarly or traditional
            reports wherever possible.
          </p>
          <ul>
            <li>Translations of the Qur’an are interpretations of meaning and do not replace the Arabic text.</li>
            <li>Hadith gradings, historical reports and scholarly opinions may differ among schools and scholars.</li>
            <li>Learning materials are provided for education and reflection; they are not a fatwa or a substitute for qualified scholarly guidance on your personal circumstances.</li>
            <li>For matters of worship, family, finance or personal religious rulings, please consult a qualified, trustworthy scholar.</li>
          </ul>
          <p>
            If you believe a source, attribution or translation on the Platform contains an error, please
            tell us through ICT Support or the contact details below so it can be reviewed.
          </p>
        </>
      ),
    },
    {
      id: 'learning-certificates',
      title: 'Learning, CBT Assessments and Certificates',
      body: (
        <>
          <p>
            The Platform offers tutorials, Islamiyya classes, learning paths, Study Hub levels, CBT practice
            and timed assessments. Depending on the programme, your enrolment, progress, scores and results
            may be saved to your account and visible to authorised tutors and officers.
          </p>
          <ul>
            <li>Assessment rules — including time limits, permitted materials and anti-cheat monitoring — form part of these Terms. Leaving a test, swapping tabs or attempting to circumvent controls may result in a penalty or automatic submission.</li>
            <li>Results and ranks are published for learning and recognition; they remain subject to review and correction where an error or misconduct is found.</li>
            <li>Certificates are issued after the required approvals and are verified with a certificate number. Anyone may preview a published certificate, but downloading or printing a certificate is limited to the named recipient and authorised NAMETS officers.</li>
            <li>You must not alter, forge, duplicate in a misleading way, or present an expired or revoked certificate as current.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'community-services',
      title: 'Community Services, Marketplace, Bookings, Forms and Donations',
      body: (
        <>
          <p>
            The Platform also hosts announcements, event bookings, lost-and-found listings, lectures,
            publications, shop items, forms, applications and voluntary donation campaigns. Some services
            are offered by NAMETS directly; others may be offered by members or partners and are clearly
            described on the relevant page.
          </p>
          <ul>
            <li>Prices, availability, eligibility requirements and deadlines are shown on each listing and may change before you complete a transaction.</li>
            <li>Online payments are processed by our payment provider. NAMETS does not store your full card details.</li>
            <li>Donations are voluntary contributions to stated causes. A campaign may be paused or closed once its purpose is fulfilled or circumstances change.</li>
            <li>Bookings, purchases, claims and applications are subject to the specific rules, confirmation steps and verification described on the Platform.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'user-content',
      title: 'Your Content and Intellectual Property',
      body: (
        <>
          <p>
            You retain ownership of content you submit — such as support messages, form responses, profile
            details, listing descriptions, images, questions or feedback. By submitting content, you grant
            NAMETS a non-exclusive, royalty-free licence to host, store, display, format, moderate and
            share that content only as needed to operate and administer the Platform.
          </p>
          <p>
            You confirm that you have the rights needed to submit your content and that it does not
            infringe anyone else’s rights. The NAMETS name, logo, seal, certificate designs, website
            layout and original materials belong to NAMETS or their respective authors and may not be
            used commercially without permission.
          </p>
          <p>
            Third-party books, datasets and open-source components remain subject to their own licences,
            which are acknowledged where relevant on the Platform.
          </p>
        </>
      ),
    },
    {
      id: 'privacy',
      title: 'Privacy and Personal Data',
      body: (
        <>
          <p>
            Your use of the Platform is also governed by our{' '}
            <Link to="/privacy">Privacy Policy</Link>, which explains what personal data we collect,
            why we collect it, how it is stored and protected, who processes it, and the rights you
            have under applicable data-protection law.
          </p>
          <p>
            In particular, your Quran reading position, memorisation progress, CBT attempts, tutorial
            enrolments and certificate records may be saved to personalise your experience and support
            your academic and spiritual progress.
          </p>
        </>
      ),
    },
    {
      id: 'third-parties',
      title: 'Third-Party Services and Links',
      body: (
        <>
          <p>
            The Platform relies on trusted third-party providers for authentication, hosting, content
            delivery, email delivery, payments and media. It may also link to external websites or
            resources, including Qur’an and hadith references.
          </p>
          <p>
            We do not control external websites and are not responsible for their content, security or
            privacy practices. Your use of a third-party service may be subject to that provider’s own
            terms and policies.
          </p>
        </>
      ),
    },
    {
      id: 'availability',
      title: 'Availability and Disclaimer of Warranties',
      body: (
        <>
          <p>
            We work to keep the Platform available, accurate and secure, but it is provided on an
            “as is” and “as available” basis. Maintenance, network failures, provider outages, feature
            changes or events beyond our control may interrupt access or delay emails, results or
            notifications.
          </p>
          <p>
            To the fullest extent permitted by law, NAMETS makes no warranties of any kind, whether
            express or implied, about uninterrupted availability, error-free operation, fitness for a
            particular purpose or the completeness of any content.
          </p>
        </>
      ),
    },
    {
      id: 'liability',
      title: 'Limitation of Liability and Indemnity',
      body: (
        <>
          <p>
            To the fullest extent permitted by Nigerian law, NAMETS, its officers, volunteers, tutors
            and contributors will not be liable for indirect, incidental, special or consequential
            losses, loss of data, loss of opportunity or reliance on content obtained through the
            Platform.
          </p>
          <p>
            You agree to indemnify and hold harmless NAMETS and its officers from any claim, loss or
            liability arising from your breach of these Terms, your misuse of the Platform or content
            you submit in violation of another person’s rights. Nothing in these Terms limits liability
            that cannot lawfully be limited.
          </p>
        </>
      ),
    },
    {
      id: 'termination',
      title: 'Suspension and Termination',
      body: (
        <>
          <p>
            You may stop using the Platform at any time and may request deletion of your account by
            contacting us. NAMETS may suspend, restrict or terminate access where these Terms are
            breached, where required to protect users or the Platform, or where an account is no
            longer eligible.
          </p>
          <p>
            Some records — for example approved results, issued certificates, financial records or
            audit logs — may be retained where necessary for verification, legal or administrative
            purposes, as explained in the Privacy Policy.
          </p>
        </>
      ),
    },
    {
      id: 'changes',
      title: 'Changes to These Terms',
      body: (
        <>
          <p>
            NAMETS may update these Terms from time to time to reflect new features, changes in law or
            improvements in how the Platform operates. The “Last updated” date at the top of this page
            shows when this version took effect.
          </p>
          <p>
            Where changes are material, we will take reasonable steps to bring them to your attention.
            Continuing to use the Platform after updated Terms take effect constitutes acceptance of
            the revised Terms.
          </p>
        </>
      ),
    },
    {
      id: 'governing-law',
      title: 'Governing Law and Disputes',
      body: (
        <>
          <p>
            These Terms are governed by the laws of the Federal Republic of Nigeria. Before starting
            formal proceedings, please contact us so we can try to resolve the matter amicably through
            the association’s officers or ICT team.
          </p>
          <p>
            If a dispute cannot be resolved informally, it will be subject to the jurisdiction of the
            competent courts in Kaduna State, Nigeria, unless the law requires otherwise. If any
            provision of these Terms is found unenforceable, the remaining provisions remain in effect.
          </p>
        </>
      ),
    },
    {
      id: 'contact',
      title: 'Contact Us',
      body: (
        <>
          <p>
            Questions, notices or complaints about these Terms or the Platform may be sent to:
          </p>
          <div className="legal-contact-card">
            <div>
              <strong>NAMETS ICT Support</strong>
              <span>National Association of Muslim Engineering and Technology Students</span>
              <span>Faculty of Engineering, Main Campus, Ahmadu Bello University, Zaria</span>
            </div>
            <div className="legal-contact-links">
              <a href="mailto:nametsabu@gmail.com"><i className="fas fa-envelope" aria-hidden="true" /> nametsabu@gmail.com</a>
              <Link to="/support"><i className="fas fa-headset" aria-hidden="true" /> Open ICT Support</Link>
            </div>
          </div>
        </>
      ),
    },
  ], [])

  return (
    <LegalLayout
      kind="terms"
      badge="Legal & Trust"
      title="Terms of Service"
      lead="Clear, fair rules for using the NAMETS platform — built to protect our community, our learning spaces and the trust placed in every certificate and result."
      intro={
        <p>
          Welcome to NAMETS. These Terms explain what you can expect from the Platform and what we ask
          of every member, student, tutor and visitor who uses it. We have written them in plain language
          so they are easy to read and easy to follow.
        </p>
      }
      sections={sections}
      other={{
        to: '/privacy',
        label: 'Privacy Policy',
        blurb: 'See what personal data NAMETS collects, how it is used and protected, and the rights you have over your information.',
      }}
    />
  )
}

export function Privacy() {
  const sections: LegalSection[] = useMemo(() => [
    {
      id: 'overview',
      title: 'Overview and Scope',
      body: (
        <>
          <p>
            NAMETS respects your privacy and handles your personal data with care. This Privacy Policy
            explains how the National Association of Muslim Engineering and Technology Students at
            Ahmadu Bello University, Zaria collects, uses, shares, stores and protects personal data
            when you use the NAMETS Platform.
          </p>
          <p>
            It applies to the website, member dashboard, Islam Center, learning and CBT tools,
            certificates and awards, support desk, community services and any other NAMETS service that
            links to this Policy. It does not cover third-party websites we link to.
          </p>
        </>
      ),
    },
    {
      id: 'controller',
      title: 'Who We Are and How to Contact Us',
      body: (
        <>
          <p>
            For the purposes of the Nigeria Data Protection Act 2023 and related regulations, NAMETS
            is the controller of personal data processed through the Platform. Our ICT officers and
            authorised executives manage the Platform on the association’s behalf.
          </p>
          <p>
            You can reach us about privacy questions, data access or deletion requests at{' '}
            <a href="mailto:nametsabu@gmail.com">nametsabu@gmail.com</a> or through{' '}
            <Link to="/support">ICT Support</Link>. Please include enough detail for us to identify
            your account and understand your request.
          </p>
        </>
      ),
    },
    {
      id: 'data-we-collect',
      title: 'Personal Data We Collect',
      body: (
        <>
          <p>We collect only the information needed to run the Platform and serve the NAMETS community:</p>
          <ul>
            <li><strong>Account data</strong> — your name, email address, password (stored only as a secure hash), verification status and account roles or offices.</li>
            <li><strong>Profile data</strong> — optional details you choose to add, such as gender, department, matriculation number, phone number, address, level, CGPA, skills, photo or profile biography.</li>
            <li><strong>Academic and learning data</strong> — course enrolments, tutorial registrations, Islamiyya applications, exam and CBT attempts, answers, scores, ranks, reading positions, memorisation progress, Study Hub progress, XP and certificates.</li>
            <li><strong>Officer and signature data</strong> — for authorised officers, a signature image stored privately and embedded only into approved certificates or memos; role and approval records.</li>
            <li><strong>Community and service data</strong> — announcements, support tickets, questions, form responses, resource submissions, bookings, orders, claims, lost-and-found and donation records you submit.</li>
            <li><strong>Payment data</strong> — when you pay for an item, booking or form, our payment provider processes the transaction. We receive confirmation, amounts, references and limited payment metadata, not your full card number.</li>
            <li><strong>Communications data</strong> — emails, notification subscriptions, verification and password-reset records, and messages you send to ICT Support or officers.</li>
            <li><strong>Technical data</strong> — basic security and service logs such as request time, browser type, device information and errors needed to protect and operate the Platform.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'how-we-use',
      title: 'How We Use Personal Data and Our Lawful Bases',
      body: (
        <>
          <p>We use personal data to:</p>
          <ul>
            <li>create and authenticate your account, verify your email and keep your session secure;</li>
            <li>provide your dashboard, personalised learning progress, results, certificates and reminders;</li>
            <li>administer academic programmes, tutorials, CBT assessments, competitions, certificates and awards;</li>
            <li>process bookings, orders, forms, applications, claims and donations, and maintain related records;</li>
            <li>send service messages, password resets, verification emails and the announcements, event or prayer reminders you choose to receive;</li>
            <li>respond to support requests, questions and feedback;</li>
            <li>protect the Platform against fraud, abuse, cheating, unauthorised access and security incidents; and</li>
            <li>maintain audit records, improve features and understand how the Platform is used.</li>
          </ul>
          <p>
            We process personal data on the basis of performing our agreement with you (providing the
            Platform and services you request), our legitimate interests in running and securing the
            association’s services, your consent (for example for optional profile details, notification
            emails or microphone-based recitation practice), compliance with legal obligations, and
            where needed to establish or defend legal claims.
          </p>
        </>
      ),
    },
    {
      id: 'islamic-learning-data',
      title: 'Qur’an and Islamic Learning Data',
      body: (
        <>
          <p>
            When you are signed in, the Islam Center may save your Quran reading position, memorisation
            scores, learning-path progress, Study Hub progress and associated XP to your account so you
            can continue where you left off across devices.
          </p>
          <p>
            Hifz recitation practice runs in your browser. Your microphone input is used to compare the
            recitation on your device; we do not store recordings of your voice on our servers. Some
            audio and lesson content may be cached on your device for offline use, and you can clear it
            from your browser or the app’s offline controls.
          </p>
        </>
      ),
    },
    {
      id: 'cookies-storage',
      title: 'Cookies, Local Storage and Device Features',
      body: (
        <>
          <p>
            We use essential cookies and browser storage to keep you signed in, protect forms against
            cross-site request forgery and remember your preferences. Depending on the features you use,
            local and session storage may hold:
          </p>
          <ul>
            <li>authentication tokens managed by our authentication provider and the app;</li>
            <li>your theme, language, UI and accessibility preferences;</li>
            <li>recently visited page positions to restore your place when you navigate back;</li>
            <li>cached API responses and offline lesson or audio resources; and</li>
            <li>notification permissions or device-level settings you have chosen to enable.</li>
          </ul>
          <p>
            You can clear browser storage and cookies through your browser settings, though some
            features (such as staying signed in) may stop working. We do not sell your personal data
            or use it for third-party advertising.
          </p>
        </>
      ),
    },
    {
      id: 'sharing',
      title: 'When We Share Data and Who Processes It',
      body: (
        <>
          <p>
            We do not sell personal data. Access within NAMETS is restricted to authorised officers and
            administrators who need it for their role, using role-based permissions. We share data with
            trusted service providers who process it on our behalf, including providers for:
          </p>
          <ul>
            <li>authentication, database and file storage (Supabase);</li>
            <li>hosting and application delivery (Render and Cloudflare);</li>
            <li>transactional email delivery (such as Brevo); and</li>
            <li>online payment processing (Paystack) when you make a payment.</li>
          </ul>
          <p>
            These providers are bound by their own contractual and legal obligations to protect data.
            Some public information — such as published announcements, published certificates (showing
            the recipient’s name, title and reason), executives, patrons, developers and public gallery
            items — is visible to other visitors by design.
          </p>
          <p>
            We may also disclose data where required by law, by a valid regulatory request, to protect
            the safety of our community, or in connection with a serious disciplinary or legal matter.
          </p>
        </>
      ),
    },
    {
      id: 'international-transfers',
      title: 'International Transfers',
      body: (
        <>
          <p>
            Our service providers may store or process data on servers outside Nigeria. Where personal
            data is transferred internationally, we rely on the providers’ appropriate safeguards and
            contractual protections, and we take reasonable steps to ensure your data receives an
            adequate level of protection consistent with applicable law.
          </p>
        </>
      ),
    },
    {
      id: 'retention',
      title: 'How Long We Keep Data',
      body: (
        <>
          <p>
            We keep personal data only for as long as needed for the purposes described in this Policy.
            Account and profile data is retained while your account is active and for a reasonable
            period afterwards where needed for record-keeping.
          </p>
          <p>
            Academic records, examination and CBT results, approved certificates, financial records and
            audit logs may be retained for verification and legal or administrative purposes even after
            an account is closed. Where retention is no longer justified, data is deleted or anonymised.
            Deleted accounts are anonymised where related records — such as published results or
            certificates — must be retained.
          </p>
        </>
      ),
    },
    {
      id: 'security',
      title: 'How We Protect Your Data',
      body: (
        <>
          <p>
            We use technical and organisational measures designed to protect personal data, including:
          </p>
          <ul>
            <li>strong password hashing with Argon2;</li>
            <li>email verification and secure password-reset flows;</li>
            <li>rate limiting and abuse protection on sensitive actions;</li>
            <li>HTTPS encryption for data in transit and access controls on server and administrative systems;</li>
            <li>role-based permissions and audit trails for officer and administrative actions; and</li>
            <li>restricting certificate downloads and private officer tools to authorised users.</li>
          </ul>
          <p>
            No method of storage or transmission is completely secure. If you believe your account or
            data has been compromised, please contact ICT Support immediately so we can investigate and
            help secure it.
          </p>
        </>
      ),
    },
    {
      id: 'your-rights',
      title: 'Your Privacy Rights',
      body: (
        <>
          <p>
            Under the Nigeria Data Protection Act 2023 and applicable law, you may have the right to:
          </p>
          <ul>
            <li>be informed about how your personal data is used;</li>
            <li>request access to the personal data we hold about you;</li>
            <li>ask us to correct inaccurate or incomplete data;</li>
            <li>request deletion or restriction of processing in appropriate circumstances;</li>
            <li>object to certain processing based on legitimate interests;</li>
            <li>withdraw consent where processing is based on consent (such as optional emails); and</li>
            <li>receive a portable copy of data you provided, where applicable.</li>
          </ul>
          <p>
            To exercise any of these rights, contact us at{' '}
            <a href="mailto:nametsabu@gmail.com">nametsabu@gmail.com</a>. We may need to verify your
            identity and will respond within a reasonable period. If you are not satisfied with our
            response, you may lodge a complaint with the Nigeria Data Protection Commission (NDPC).
          </p>
        </>
      ),
    },
    {
      id: 'children',
      title: 'Children and Young Members',
      body: (
        <>
          <p>
            The Platform is intended primarily for university students and members of the NAMETS
            community. We do not knowingly collect personal data from children under 13. Where a
            younger student is permitted to participate in a programme through a parent, guardian or
            school, we expect the appropriate consent and supervision. If you believe a child has
            provided us personal data without proper authority, please contact us so we can address it.
          </p>
        </>
      ),
    },
    {
      id: 'changes',
      title: 'Changes to This Privacy Policy',
      body: (
        <>
          <p>
            We may update this Policy as the Platform grows, as our services change or as the law
            requires. The “Last updated” date at the top of this page shows the current version. Where
            changes are significant, we will take reasonable steps to notify you through the Platform
            or by email.
          </p>
        </>
      ),
    },
    {
      id: 'contact',
      title: 'Contact and Data Requests',
      body: (
        <>
          <p>
            For privacy questions, access or deletion requests, or concerns about how your data is
            handled, contact the NAMETS ICT team:
          </p>
          <div className="legal-contact-card">
            <div>
              <strong>NAMETS ICT Support</strong>
              <span>National Association of Muslim Engineering and Technology Students</span>
              <span>Faculty of Engineering, Main Campus, Ahmadu Bello University, Zaria</span>
            </div>
            <div className="legal-contact-links">
              <a href="mailto:nametsabu@gmail.com"><i className="fas fa-envelope" aria-hidden="true" /> nametsabu@gmail.com</a>
              <Link to="/support"><i className="fas fa-headset" aria-hidden="true" /> Open ICT Support</Link>
            </div>
          </div>
        </>
      ),
    },
  ], [])

  return (
    <LegalLayout
      kind="privacy"
      badge="Privacy & Data"
      title="Privacy Policy"
      lead="How NAMETS collects, uses and protects your personal data — with transparency, restraint and respect for the trust you place in us."
      intro={
        <p>
          Your data matters. This Policy explains, in plain language, what we collect when you use the
          NAMETS Platform, why we need it and the choices you have. We collect only what is needed to
          serve the community well.
        </p>
      }
      sections={sections}
      other={{
        to: '/terms',
        label: 'Terms of Service',
        blurb: 'Read the rules that govern accounts, community conduct, learning, CBT assessments, certificates and other NAMETS services.',
      }}
    />
  )
}
