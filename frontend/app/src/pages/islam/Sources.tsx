import { Link } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'

interface Row {
  name: string
  what: string
  licence: string
  url: string
  use: string
}

const CONTENT: Row[] = [
  {
    name: 'Tanzil.net',
    what: 'Quran Uthmani text',
    licence: 'CC BY 3.0',
    url: 'https://tanzil.net/',
    use: 'All Arabic ayah text in the reader.',
  },
  {
    name: 'Saheeh International',
    what: 'English translation',
    licence: 'Publisher terms — shown unchanged',
    url: 'https://quran.com/',
    use: 'The default English translation beside each ayah.',
  },
  {
    name: 'hadith-json',
    what: 'Nine hadith collections, 40,943 reports',
    licence: 'ISC (dataset)',
    url: 'https://github.com/AhmedBaset/hadith-json',
    use: 'Arabic and English hadith text, chapters and numbering.',
  },
  {
    name: 'sunnah.com',
    what: 'Hadith reference pages',
    licence: 'Site terms — we link, we do not re-crawl',
    url: 'https://sunnah.com/',
    use: 'Every hadith links to its source page.',
  },
  {
    name: 'Hisn al-Muslim',
    what: 'Duas and adhkar, 134 entries',
    licence: 'MIT (JSON distribution)',
    url: 'https://github.com/rn0x/hisn_almuslim_json',
    use: 'The duas module, with references.',
  },
  {
    name: 'quran_website',
    what: 'Surah metadata and reader data shape',
    licence: 'MIT',
    url: 'https://github.com/rn0x/quran_website',
    use: 'Surah metadata, juz/page/sajda fields, reader structure.',
  },
  {
    name: 'islamic-prophets-stories',
    what: '25 prophets, source-typed paragraphs',
    licence: 'MIT',
    url: 'https://github.com/.../islamic-prophets-stories',
    use: 'The content model for prophets (Phase C).',
  },
  {
    name: 'Sirah dataset (Mendeley)',
    what: '302 sourced sirah sections across 5 eras',
    licence: 'CC BY 4.0',
    url: 'https://doi.org/10.17632/mwmzf8c2r5.1',
    use: 'The sirah timeline (Phase C), attributed to Ar-Rāḥiq al-Makhtūm.',
  },
  {
    name: 'Ar-Rāḥiq al-Makhtūm',
    what: 'The sealed nectar — sirah source text',
    licence: 'Attribution required via the dataset',
    url: 'https://doi.org/10.17632/mwmzf8c2r5.1',
    use: 'Underlying book for the sirah dataset.',
  },
  {
    name: 'Stories of the Prophets — Sayyid Abul Hasan Ali Nadwi',
    what: 'Qisas al-Anbiya reference text',
    licence: 'Book — attribution required',
    url: 'https://archive.org/details/stories-of-the-prophets-nadwi',
    use: 'Prophet narratives and source-typed paragraphs.',
  },
  {
    name: 'Stories of the Prophets — Shaykh As-Sadi',
    what: 'Qisas al-Anbiya reference text (2 volumes)',
    licence: 'Book — attribution required',
    url: 'https://archive.org/details/stories-of-the-prophets-assadi',
    use: 'Prophet narratives with Qurʼan and tradition sourcing.',
  },
  {
    name: 'Muhammad: Man and Prophet — Adil Isah',
    what: 'Seerah reference text',
    licence: 'Book — attribution required',
    url: 'https://archive.org/details/muhammad-man-and-prophet',
    use: 'Seerah and prophet biography reference.',
  },
  {
    name: 'The Life of Muhammad — Muhammad Husayn Haykal',
    what: 'Classic seerah text',
    licence: 'Book — attribution required',
    url: 'https://archive.org/details/lifeofmuhammad0000hayk',
    use: 'Seerah reference and timeline events.',
  },
  {
    name: 'A History of the Prophets of Islam — Vol 1',
    what: 'Prophet history reference',
    licence: 'Book — attribution required',
    url: 'https://archive.org/details/history-of-the-prophets-of-islam',
    use: 'Historical context for prophet stories.',
  },
  {
    name: 'Islam Foundations Research Guide (Part 1)',
    what: 'NAMETS level guide (levels 1–6)',
    licence: 'NAMETS — original',
    url: '/app/islam/sources',
    use: 'Basis for Study Hub level descriptions and module notes.',
  },
]

const CODE: Row[] = [
  {
    name: 'adhan-js',
    what: 'Prayer-time calculation',
    licence: 'MIT',
    url: 'https://github.com/batoulapps/adhan-js',
    use: 'Prayer times, methods and high-latitude rules (Phase B).',
  },
  {
    name: 'ahkam_tajweed',
    what: 'Rust tajweed annotator',
    licence: 'MIT OR Apache-2.0',
    url: 'https://github.com/.../ahkam_tajweed',
    use: 'Compiled to WebAssembly for per-ayah tajweed (Phase C).',
  },
  {
    name: 'fiqh-mcp-server',
    what: 'Fiqh entry schema',
    licence: 'MIT',
    url: 'https://github.com/.../fiqh-mcp-server',
    use: 'Schema only; rulings are authored and reviewed by NAMETS.',
  },
  {
    name: 'WaqtX',
    what: 'Prayer times and Qibla reference',
    licence: 'MIT',
    url: 'https://github.com/WaqtX/WaqtX',
    use: 'Cross-checked prayer-time conventions.',
  },
  {
    name: 'Islamic History Website',
    what: 'Islamic history reference',
    licence: 'MIT',
    url: 'https://github.com/.../Islamic_History_Website',
    use: 'History timeline cross-reference (Level 6).',
  },
  {
    name: 'The Prophets (gh-pages)',
    what: 'Prophet stories frontend reference',
    licence: 'MIT',
    url: 'https://github.com/.../The-Prophets',
    use: 'UI and navigation patterns for prophet pages.',
  },
  {
    name: 'Sirah Islamic History Studio',
    what: 'Sirah and history content',
    licence: 'MIT',
    url: 'https://github.com/.../sirah-islamic-history-studio',
    use: 'Sirah section cross-reference.',
  },
  {
    name: 'Tauhid Islam',
    what: 'Tawhid reference',
    licence: 'MIT',
    url: 'https://github.com/.../tauhid-islam',
    use: 'Level 2 (Beliefs) tawhid cross-reference.',
  },
]

const REFERENCE: Row[] = [
  {
    name: 'Mihrab',
    what: 'Product reference — mushaf, hifz, attribution pattern',
    licence: 'AGPL-3.0 — read only, no code copied',
    url: 'https://github.com/MihrabHQ/Mihrab',
    use: 'Studied for UX and the ṣaḥīḥ/ḥasan hadith policy. No code reused.',
  },
  {
    name: 'Nawaetu',
    what: 'Sirah dataset host',
    licence: 'AGPL-3.0 code; dataset CC BY 4.0',
    url: 'https://github.com/.../nawaetu',
    use: 'Only the CC BY 4.0 dataset, never the application code.',
  },
  {
    name: 'IslamBot',
    what: 'Feature checklist',
    licence: 'GPL-3.0 — read only',
    url: 'https://github.com/.../IslamBot',
    use: 'Command taxonomy reference only.',
  },
]

function Table({ rows, title, note }: { rows: Row[]; title: string; note: string }) {
  return (
    <section className="islam-section">
      <div className="islam-section-head">
        <h2>{title}</h2>
        <div className="islam-rule" />
      </div>
      <p className="islam-lede" style={{ marginBottom: 14 }}>{note}</p>
      <div className="source-list">
        {rows.map((r) => (
          <div key={r.name} className="source-row">
            <div>
              <strong>{r.name}</strong>
              <div style={{ marginTop: 3 }}><span>{r.what}</span></div>
            </div>
            <div>
              <span>{r.use}</span>
              <div style={{ marginTop: 4 }}><span className="islam-chip gold">{r.licence}</span></div>
            </div>
            <a href={r.url} target="_blank" rel="noreferrer noopener">
              Source <Icon name="external" size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
            </a>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Sources() {
  const stats = useCachedData('islam:stats', apiIslam.stats)

  return (
    <div className="islam-fade">
      <div className="islam-section-head">
        <h2>Sources &amp; credits</h2>
        <div className="islam-rule" />
      </div>

      <p className="islam-lede">
        Nothing in the Islam Center is unattributed. This register lists every dataset,
        translation, library and reference we rely on, its licence and what we use it for.
        In production this page is generated from the database, so a new source cannot be
        published without appearing here.
      </p>

      <div className="islam-chip-row" style={{ marginTop: 16 }}>
        <span className="islam-chip accent">{stats.data?.ayahs?.toLocaleString() ?? '—'} ayahs</span>
        <span className="islam-chip accent">{stats.data?.hadith?.toLocaleString() ?? '—'} hadith</span>
        <span className="islam-chip accent">{stats.data?.duas ?? '—'} duas</span>
        <span className="islam-chip">9 collections</span>
      </div>

      <Table
        rows={CONTENT}
        title="Religious content"
        note="Content licences are separate from the licence of the repository that distributed them. Where a dataset's upstream text carries its own terms, those terms govern."
      />
      <Table
        rows={CODE}
        title="Libraries and engines"
        note="Permissively licensed code we adopt or compile, with the copyright notice preserved in THIRD_PARTY_NOTICES.md."
      />
      <Table
        rows={REFERENCE}
        title="Studied, not copied"
        note="Copyleft or unlicensed projects we read to learn from. No code, styles or assets from these projects are included in NAMETS."
      />

      <div className="islam-note" style={{ marginTop: 26 }}>
        <Icon name="info" size={17} />
        <span>
          Found an attribution that is wrong or missing? Report it through the NAMETS contact
          page and we will correct or remove the material. This is a promise, not a footer.
        </span>
      </div>

      <div className="islam-pager" style={{ justifyContent: 'flex-start' }}>
        <Link to="/islam" className="islam-btn ghost">
          <Icon name="arrow-left" size={15} /> Back to the hub
        </Link>
      </div>
    </div>
  )
}
