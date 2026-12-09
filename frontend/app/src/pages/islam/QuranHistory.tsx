import { Link } from 'react-router-dom'
import Icon from './Icon'

/**
 * The story of the Quran: how it was revealed, preserved and organised —
 * the cave at Hira, the Makkan and Madinan years, compilation under Abu
 * Bakr and 'Uthman, and the shape of the book we read today.
 */

const TIMELINE: { when: string; title: string; body: string }[] = [
  {
    when: 'Before 610 CE',
    title: 'An oral culture',
    body: 'Mecca in the Hijaz ran on memory. Poetry and genealogy were carried by trained voices, not paper. When revelation came, its first home was the hearts of its hearers — reciters (qurrā’) memorised whole passages within days of hearing them, and scribes wrote them on whatever was at hand: palm leaves, shoulder blades, flat stones and parchment.',
  },
  {
    when: '610 CE · Cave Hira',
    title: '“Read!” — the first revelation',
    body: 'According to Islamic tradition, the Prophet Muhammad ﷺ, aged forty, was meditating in Cave Hira above Mecca when the Angel Jibril (Gabriel) embraced him and commanded: “Read, in the name of your Lord who created” (96:1). Those first revealed verses speak of the pen and teaching humanity what it did not know. Trembling, he returned home; his wife Khadijah bint Khuwaylid believed him at once and took him to her cousin Waraqah ibn Nawfal, a scholar of earlier scriptures, who recognised the same heavenly messenger (nāmūs) sent to Moses.',
  },
  {
    when: '610–622 · Makkan years',
    title: 'Thirteen years of call in Mecca',
    body: 'Revelation continued over twenty-three years. The Makkan surahs that came first are typically shorter, rhythmic and intense: one God, the reckoning, the stories of earlier prophets as warnings and comfort, and signs in nature. The ḥuffāẓ — those who memorised — grew alongside the small, persecuted first community.',
  },
  {
    when: '622–632 · Madinan years',
    title: 'A community takes shape',
    body: 'After the Hijrah to Madina, revelation addressed a growing society: prayer and charity organised, law for family, finance and defence, relations with neighbours, and long instructional surahs such as al-Baqarah (2) and al-Nisā’ (4). Madinan verses are usually longer and more legislative in tone. The two registers — Makkan heartbeat, Madinan constitution — are why classical scholars classify every surah by where it was revealed.',
  },
  {
    when: '632–644 · Compilation',
    title: 'Written down in one place',
    body: 'Scribes such as Zayd ibn Thabit had written revelation during the Prophet’s ﷺ lifetime, and companions memorised it entire. After the Battle of Yamama (632), where many memorizers fell, Caliph Abu Bakr commissioned Zayd to gather every fragment and testimony into a single collection — kept thereafter with Ḥafṣah, the Prophet’s ﷺ widow.',
  },
  {
    when: 'c. 650 · Standardisation',
    title: 'One consonantal text',
    body: 'As Islam spread, regional copies diverged in spelling and reading. Caliph ‘Uthmān ibn ‘Affān commissioned a standard consonantal text in the dialect of Quraysh, sent master copies to the garrison cities, and asked that other codices be retired. The companion codices he produced are the ancestors of every printed mushaf (Quran volume) today — consonants shared, while vowelisation and recitation (qirā’āt) preserved the plurality of authorised readings.',
  },
  {
    when: 'To the present',
    title: 'Preserved by voices and by ink',
    body: 'Two chains carried the text unbroken: the written mushaf and the oral sanad (chain) of teacher-to-student recitation, memorised word-perfect by millions of ḥuffāẓ alive today — traditionally counted in the millions worldwide. Modern finds sit comfortably beside the tradition: the Birmingham Qur’an manuscript’s parchment radiocarbon-dates to 568–645 CE, within a generation of the Prophet ﷺ, and its text matches the ‘Uthmānic standard.',
  },
]

const STRUCTURE: { label: string; value: string; note: string }[] = [
  { label: 'Surahs', value: '114', note: 'Chapters, roughly longest-first after al-Fātiḥah' },
  { label: 'Ayahs', value: '6,236', note: 'Verses (counts vary slightly by counting method)' },
  { label: 'Pages', value: '604', note: 'In the standard Madani mushaf' },
  { label: 'Ajzā’', value: '30', note: 'Equal parts for a month of reading' },
  { label: 'Longest surah', value: 'al-Baqarah · 286', note: '“The Cow” — the second chapter' },
  { label: 'Shortest surah', value: 'al-Kawthar · 3', note: '“Abundance” — the final chapter' },
]

const SPOTLIGHTS: { title: string; ref: string; lesson: string }[] = [
  { title: 'al-Fātiḥah', ref: '1 · The Opening', lesson: 'A seven-verse prayer for guidance that opens every unit of Muslim prayer — praise, mercy, and “guide us along the straight path”.' },
  { title: 'al-Baqarah', ref: '2 · The Cow', lesson: 'Covenant, patience and community: Israelite history retold, law for society, and the longest continuous passage in the Quran.' },
  { title: 'al-Kahf', ref: '18 · The Cave', lesson: 'Four trials — faith, wealth, knowledge and power — matched by four stories. Tradition places the physical middle of the 604-page mushaf inside this surah.' },
  { title: 'Yā Sīn', ref: '36', lesson: 'Popularly called “the heart of the Quran”: resurrection argued from nature reviving, and a warning about heedlessness.' },
  { title: 'al-Raḥmān', ref: '55 · The Most Merciful', lesson: 'Creation’s gifts catalogued again and again behind one refrain — “Which of your Lord’s favours will you both deny?”' },
  { title: 'al-Mulk', ref: '67 · Sovereignty', lesson: 'The heavens read as evidence of a King whose dominion is flawless; many recite it nightly before sleep, following the Prophet’s ﷺ example.' },
  { title: 'al-Ikhlāṣ', ref: '112 · Sincerity', lesson: 'Four verses, counted equal in reward to a third of the Quran for its pure statement of tawḥīd: “Say: He is God, the One.”' },
  { title: 'al-Falaq & al-Nās', ref: '113–114 · The/Daybreak & Mankind', lesson: 'The final pair — seeking refuge in the Lord of daybreak and the Lord of mankind — closing the book where protection began.' },
]

const LESSONS = [
  'Guidance before grammar: the Quran calls itself hudā — guidance — and reads law, story and sign as one curriculum for character.',
  'Mercy frames everything: all but one surah open “In the name of God, the Most Gracious, the Most Merciful”.',
  'History as mirror: the same episodes recur across surahs, each time angled to the audience’s need — repetition with purpose.',
  'Reason invited: verses end “will you not reason?”, “do they not reflect?” — reflection (tadabbur) is worship, not homework.',
  'Balance of awe and hope: warning and glad tidings sit verse-neighbours; the middle of the book is a cave of trials, its end a prayer for refuge.',
]

export default function QuranHistory() {
  return (
    <div className="islam-fade">
      <div className="islam-section-head">
        <h2>How the Quran came to us</h2>
        <div className="islam-rule" />
        <span className="islam-chip">History of the Quran</span>
      </div>

      <p className="islam-lede" style={{ maxWidth: 760 }}>
        From a cave above Mecca to the mushaf on your shelf: who received the Quran, where
        and when each part descended, how companions memorised and wrote it, and how it was
        gathered into the book read today in every language on earth.
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '16px 0 26px' }}>
        <Link to="/islam/quran" className="islam-btn primary">Open the Quran reader</Link>
        <Link to="/islam/quran/science" className="islam-btn ghost">Quran &amp; science</Link>
      </div>

      <section className="islam-card" style={{ padding: '24px 26px', marginBottom: 22 }}>
        <h3 style={{ marginTop: 0 }}>The shape of the book</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 14 }}>
          {STRUCTURE.map((row) => (
            <div key={row.label}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--is-faint)' }}>{row.label}</div>
              <div style={{ fontSize: 20, fontWeight: 700, margin: '3px 0 2px' }}>{row.value}</div>
              <div style={{ fontSize: 12, color: 'var(--is-muted)', lineHeight: 1.45 }}>{row.note}</div>
            </div>
          ))}
        </div>
        <p style={{ fontSize: 13, color: 'var(--is-muted)', lineHeight: 1.6, marginBottom: 0 }}>
          The first surah revealed was al-ʿAlaq (96) — by the majority report its opening five
          verses. The last verse revealed is discussed by scholars: 2:281 (on debts settled
          with God) and 5:3 (“Today I have perfected your religion for you”) are the two main
          candidates. The final surah placed in the book is al-Nās (114).
        </p>
      </section>

      <section>
        <h3 className="islam-section-head" style={{ marginBottom: 6 }}>
          <span>Revelation &amp; preservation — a timeline</span>
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {TIMELINE.map((step) => (
            <article key={step.title} className="islam-card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span className="islam-chip gold">{step.when}</span>
                <h3 style={{ margin: 0, fontSize: 17 }}>{step.title}</h3>
              </div>
              <p style={{ margin: '10px 0 0', fontSize: 13.5, lineHeight: 1.65, color: 'var(--is-ink)' }}>{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section style={{ marginTop: 28 }}>
        <h3 style={{ marginBottom: 4 }}>Spotlights — a lesson for every part of the journey</h3>
        <p style={{ fontSize: 13, color: 'var(--is-muted)', marginTop: 0 }}>
          Eight surahs every student meets first, and what each is remembered for.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: 14 }}>
          {SPOTLIGHTS.map((s) => (
            <article key={s.title} className="islam-card" style={{ padding: '18px 20px' }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--is-faint)' }}>{s.ref}</div>
              <h4 style={{ margin: '4px 0 6px', fontSize: 16 }}>{s.title}</h4>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--is-muted)' }}>{s.lesson}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="islam-card" style={{ padding: '24px 26px', marginTop: 22 }}>
        <h3 style={{ marginTop: 0 }}>Key lessons carried through the whole book</h3>
        <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5, lineHeight: 1.6 }}>
          {LESSONS.map((lesson) => <li key={lesson}>{lesson}</li>)}
        </ul>
        <p style={{ fontSize: 12.5, color: 'var(--is-faint)', marginBottom: 0, marginTop: 16 }}>
          <Icon name="book-open" size={13} /> Sources: the classical histories of revelation
          (asbāb al-nuzūl), the standard accounts of the Abu Bakr and ‘Uthmān recensions, and
          manuscript scholarship including the Birmingham Qur’an manuscript (University of
          Birmingham, 2015). Dates follow the traditional chronology (610–632 CE).
        </p>
      </section>
    </div>
  )
}
