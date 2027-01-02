import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'
import { ScienceTopicCards, ScienceSourcesNote, Starfield } from './QuranScience'
import './miracles.css'

/**
 * Miracles of the Qur'an & Islam — a curated, source-labelled reflection.
 *
 * Claims are grouped and labelled honestly: Qur'anic signs invite study,
 * historical reports are graded by their sources, and the Qur'an's own
 * preservation and literary challenge are presented as the central miracle.
 * Nothing here is presented as a scientific proof that compels faith.
 */

type Category = 'all' | 'universe' | 'life' | 'prophecy' | 'prophetic' | 'book'

interface Miracle {
  id: string
  category: Exclude<Category, 'all'>
  title: string
  arabic?: string
  ref: string
  verse: string
  body: string
  reflection: string
  source: string
}

const CATEGORIES: { id: Category; label: string; icon: string; note: string }[] = [
  { id: 'all', label: 'All signs', icon: 'sparkle', note: 'The whole gallery' },
  { id: 'book', label: 'The Book', icon: 'book-open', note: 'Revelation & preservation' },
  { id: 'prophecy', label: 'Prophecies', icon: 'compass', note: 'Foretold and fulfilled' },
  { id: 'universe', label: 'Heavens & earth', icon: 'sun', note: 'Verses of creation' },
  { id: 'life', label: 'Life & mercy', icon: 'wave', note: 'The human story' },
  { id: 'prophetic', label: 'Prophetic signs', icon: 'moon', note: 'Miracles of the Messenger ﷺ' },
]

const MIRACLES: Miracle[] = [
  {
    id: 'quran-challenge',
    category: 'book',
    title: 'The open challenge',
    arabic: 'قُل لَّئِنِ اجْتَمَعَتِ الْإِنسُ وَالْجِنُّ عَلَىٰ أَن يَأْتُوا بِمِثْلِ هَٰذَا الْقُرْآنِ لَا يَأْتُونَ بِمِثْلِهِ',
    ref: 'Qur’an 17:88 · also 2:23, 10:38, 11:13',
    verse: '“Say: If all of mankind and the jinn gathered together to produce the like of this Qur’an, they could not produce its like, even if they helped one another.”',
    body: 'In a society that prized eloquence above almost every art, the Qur’an challenged its hearers to match its prose. The challenge was reduced from the whole book to ten surahs, then to a single surah — and the answer the Arab poets gave was not a rival text but war.',
    reflection: 'The challenge remains open. The miracle is not only that the challenge was made in the 7th century, but that the Book carrying it is still recited from memory across the world today.',
    source: 'Qur’an 2:23; 10:38; 11:13; 17:88. Classical discussions: al-Baqillani, I‘jaz al-Qur’an; al-Khattabi, Bayan i‘jaz al-Qur’an.',
  },
  {
    id: 'preservation',
    category: 'book',
    title: 'Preserved without a rival edition',
    arabic: 'إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ',
    ref: 'Qur’an 15:9',
    verse: '“Indeed, it is We who sent down the Reminder, and indeed, We will be its guardian.”',
    body: 'The Qur’an was memorised alongside its written copies from the first years of revelation. Today, millions of huffaz carry the same letter-for-letter text, and early manuscripts — including the Birmingham fragment, the Codex Parisino-petropolitanus, and the Samarkand and Topkapi codices — are studied by scholars of manuscript science.',
    reflection: 'No other ancient text has been transmitted through a living, mass-generated chain of memory and script in the same way. The preservation is both a promise in the text and a fact in history.',
    source: 'Qur’an 15:9; 85:21–22. Manuscript surveys: F. Déroche, Qur’ans of the Umayyads; M. M. al-Azami, The History of the Qur’anic Text.',
  },
  {
    id: 'byzantines',
    category: 'prophecy',
    title: 'The Romans, after their defeat',
    arabic: 'غُلِبَتِ الرُّومُ فِي أَدْنَى الْأَرْضِ وَهُم مِّن بَعْدِ غَلَبِهِمْ سَيَغْلِبُونَ',
    ref: 'Qur’an 30:2–4',
    verse: '“The Romans have been defeated in the nearest land, but they will be victorious after their defeat, within a few years.”',
    body: 'The Persians had defeated the Byzantines and taken Jerusalem in 614 CE, while the small Muslim community in Makkah was still under persecution. Verses revealed around that low point foretold that the Romans would turn the tables within a handful of years — a prediction that looked impossible at the time.',
    reflection: 'By 627–630 CE Byzantine forces had recovered the initiative, and Heraclius restored the True Cross to Jerusalem. The word “bid‘” (a few) in the verse is classically understood as three to nine years.',
    source: 'Qur’an 30:2–4; al-Tabari, Jami‘ al-Bayan; al-Qurtubi, al-Jami‘ li Ahkam al-Qur’an; Byzantine history, 614–630 CE.',
  },
  {
    id: 'abu-lahab',
    category: 'prophecy',
    title: 'Abu Lahab: a prophecy left open',
    ref: 'Qur’an 111:1–5',
    verse: '“May the hands of Abu Lahab perish, and may he perish… His wealth will not avail him, nor what he has earned. He will enter a blazing Fire…”',
    body: 'Abu Lahab was the Prophet’s ﷺ uncle and one of his fiercest opponents. The verse condemned him to die an unbeliever while he was still alive and free to proclaim Islam and embarrass the Muslim community. He never did.',
    reflection: 'The prophecy was falsifiable in the simplest way: Abu Lahab could have publicly accepted Islam at any point in the following years. His refusal has been noted by commentators from the earliest period.',
    source: 'Qur’an 111:1–5; Ibn Hisham, Sirah; al-Tabari, Tarikh.',
  },
  {
    id: 'pharaoh',
    category: 'prophecy',
    title: 'Pharaoh’s body, a sign',
    ref: 'Qur’an 10:90–92',
    verse: '“Today We will save you in your body, so that you may be a sign to those after you.”',
    body: 'The Qur’an says Pharaoh’s drowned body would be preserved as a sign. The mummy identified by 19th- and 20th-century Egyptology as a candidate for the Exodus Pharaoh (often discussed as Ramesses II or Merenptah) became a public museum exhibit.',
    reflection: 'The identification of the pharaoh is a historical question scholars debate; the verse’s own emphasis is deeper — a tyrant preserved as a warning, not a trophy.',
    source: 'Qur’an 10:90–92; classical tafsir; museum documentation of the royal mummies, Egyptian Museum, Cairo.',
  },
  {
    id: 'universe-expansion',
    category: 'universe',
    title: 'The heavens, expanded',
    arabic: 'وَالسَّمَاءَ بَنَيْنَاهَا بِأَيْدٍ وَإِنَّا لَمُوسِعُونَ',
    ref: 'Qur’an 51:47',
    verse: '“And the heaven We constructed with strength, and indeed We are expanding it.”',
    body: 'The verse speaks of the heavens being spread out and continuously widened. Edwin Hubble’s 1929 observations of redshifted galaxies gave modern cosmology its first hard evidence that the universe is expanding.',
    reflection: 'Classical commentators read the verse as describing the vastness and raising of the sky. Modern readers find in its wording a resonance with cosmic expansion — offered as reflection.',
    source: 'Qur’an 51:47; al-Tabari, Jami‘ al-Bayan; Hubble, PNAS (1929); Planck 2018 cosmology results.',
  },
  {
    id: 'orbits',
    category: 'universe',
    title: 'Each in its own orbit',
    arabic: 'وَكُلٌّ فِي فَلَكٍ يَسْبَحُونَ',
    ref: 'Qur’an 21:33 · 36:40',
    verse: '“And He is the One who created night and day, the sun and the moon; each swims along in its own orbit.”',
    body: 'The Qur’an describes the sun, moon and earth as moving on measured courses rather than fixed in place. Ancient observers saw the sun’s motion, but the image of everything “swimming” on a path is distinctive.',
    reflection: 'The word falak (orbit/flood) carries a sense of sweeping motion — a fitting image for the 230 km/s journey of the solar system around the Milky Way.',
    source: 'Qur’an 21:33; 36:38–40; al-Razi, Mafatih al-Ghayb; modern galactic dynamics.',
  },
  {
    id: 'iron',
    category: 'universe',
    title: 'Iron “sent down”',
    ref: 'Qur’an 57:25',
    verse: '“…and We sent down iron, in which there is great military might and benefits for people…”',
    body: 'The Qur’an speaks of iron as being “sent down,” and the surah itself carries the name al-Hadid (Iron). Nuclear astrophysics now explains that iron is forged in the cores of massive stars and dispersed by supernovae, arriving on Earth in meteorites.',
    reflection: 'Every iron atom in our blood was once processed inside a star — creation “sent down” in the most literal chemical sense.',
    source: 'Qur’an 57:25; stellar nucleosynthesis: Burbidge, Burbidge, Fowler & Hoyle (1957); meteoritic iron studies.',
  },
  {
    id: 'barrier',
    category: 'universe',
    title: 'Two seas, a barrier between them',
    ref: 'Qur’an 25:53 · 55:19–20',
    verse: '“He released the two seas meeting side by side; between them is a barrier which they do not transgress.”',
    body: 'Where rivers meet the sea, fresh and salt water often remain visibly distinct. Modern oceanography maps these haloclines and estuarine fronts, complete with salinity gradients and mixing zones.',
    reflection: 'The verse’s word barzakh (barrier) describes a boundary that is real yet not a wall — a precise fit for a halocline.',
    source: 'Qur’an 25:53; 55:19–20; estuarine oceanography, halocline studies.',
  },
  {
    id: 'embryo',
    category: 'life',
    title: 'Stages of the human beginning',
    ref: 'Qur’an 23:12–14 · 22:5',
    verse: '“Then We made him a drop in a firm lodging; then We made the drop a clinging clot; then the morsel-like form, bones and flesh…”',
    body: 'The Qur’an uses ordinary, concrete Arabic words for earliest human development: nutfah (drop), ‘alaqah (something that clings), mudghah (a chewed morsel), then bones clothed with flesh.',
    reflection: 'The terms are from the vocabulary of a 7th-century desert listener, not a laboratory — which is exactly why they invite a kind of awe in the reader who studies both text and embryology.',
    source: 'Qur’an 23:12–14; 22:5; classical tafsir; modern embryology texts on implantation and limb formation.',
  },
  {
    id: 'fingerprints',
    category: 'life',
    title: 'Even the fingertips',
    ref: 'Qur’an 75:3–4',
    verse: '“Does man think that We will not assemble his bones? Yes — We are able to put together even his very fingertips.”',
    body: 'Among all the bones of the body, the verse singles out the fingertips. The uniqueness of fingerprints was established only in the 19th century by Purkinje, Herschel and Galton.',
    reflection: 'The answer to the skeptic is not merely “you will be raised,” but “your very identity is known, down to the pattern on your fingers.”',
    source: 'Qur’an 75:3–4; Purkinje (1823); Galton, Finger Prints (1892).',
  },
  {
    id: 'splitting-moon',
    category: 'prophetic',
    title: 'The splitting of the moon',
    ref: 'Qur’an 54:1–2',
    verse: '“The Hour has drawn near, and the moon has split. Yet if they see a sign, they turn away and say, ‘A passing magic.’”',
    body: 'The Qur’an affirms that the moon split when the Makkans demanded a sign, and multiple hadith in al-Bukhari and Muslim report the event. The verse is itself a rare case of the Qur’an referencing a miracle in real time.',
    reflection: 'The Qur’an records the event while still insisting that signs do not force belief — the heart must choose.',
    source: 'Qur’an 54:1–2; Sahih al-Bukhari 4864–4866; Sahih Muslim 2801.',
  },
  {
    id: 'night-journey',
    category: 'prophetic',
    title: 'The night journey',
    ref: 'Qur’an 17:1',
    verse: '“Exalted is He who took His servant by night from the Sacred Mosque to the farthest Mosque, whose surroundings We have blessed…”',
    body: 'The Isra’ and Mi‘raj took the Prophet ﷺ from Makkah to Jerusalem and through the heavens in a single night. The Qur’an preserves the event in the opening verse of Surah al-Isra’.',
    reflection: 'The journey linked the two sanctuaries in a way that still shapes Islamic geography, qiblah and the daily prayer.',
    source: 'Qur’an 17:1; Sahih al-Bukhari 3207; Ibn Hisham, Sirah.',
  },
  {
    id: 'water',
    category: 'prophetic',
    title: 'Water from between the fingers',
    ref: 'Sahih al-Bukhari 3576 · Sahih Muslim 1783',
    verse: '“The companions saw water flowing from between the fingers of the Messenger of Allah ﷺ, and they drank and performed wudu.”',
    body: 'On more than one occasion in the dry desert, water welled up from the Prophet’s ﷺ fingers when his army or companions were short of it on campaign.',
    reflection: 'These reports were transmitted within the first generation of companions and form part of the mutawatir (mass-transmitted) miracle record of the Prophet ﷺ.',
    source: 'Sahih al-Bukhari 3576; Sahih Muslim 1783; Ibn Kathir, al-Bidaya wa’l-Nihaya.',
  },
  {
    id: 'tree-trunk',
    category: 'prophetic',
    title: 'The palm trunk that wept',
    ref: 'Sahih al-Bukhari 3584',
    verse: '“When the Prophet ﷺ moved away from the palm trunk on which he used to lean, it moaned like a child until he came back and embraced it.”',
    body: 'The sound of the date-palm trunk grieving when the Prophet ﷺ began using a pulpit was heard by the companions present in the mosque.',
    reflection: 'A stone and a tree bearing witness is a recurring Quranic theme — “There is nothing that does not glorify Him, but you do not understand their glorification” (17:44).',
    source: 'Sahih al-Bukhari 3584; Qur’an 17:44.',
  },
]

const PILLARS = [
  {
    icon: 'book-open',
    title: 'The Qur’an itself',
    text: 'Its unmatched eloquence, its open challenge, and its preservation through memory and manuscript are the miracle that stands with the Prophet ﷺ in every generation.',
    href: '/islam/quran',
    cta: 'Read the Qur’an',
  },
  {
    icon: 'route',
    title: 'His life, on record',
    text: 'The Prophet’s ﷺ life, character and the signs witnessed by his companions were recorded with an isnad (chain of transmission) that historians can inspect.',
    href: '/islam/prophets/muhammad',
    cta: 'Read his story',
  },
  {
    icon: 'sparkle',
    title: 'Reflection, not coercion',
    text: 'The Qur’an presents signs so that hearts may reflect: “We will show them Our signs in the horizons and within themselves until the truth becomes clear” (41:53).',
    href: '/islam/quran/science',
    cta: 'Quran & Science',
  },
]

const SOURCES = [
  'Qur’an — Tanzil.net text (CC BY 3.0), with surah and ayah references printed beside every entry.',
  'Hadith — Sahih al-Bukhari and Sahih Muslim numbering via the sunnah.com / hadith-json datasets.',
  'Classical tafsir — al-Tabari (Jami‘ al-Bayan), al-Qurtubi (al-Jami‘ li Ahkam al-Qur’an), al-Razi (Mafatih al-Ghayb).',
  'Sirah — Ibn Hisham, Sirat Rasul Allah; Ibn Kathir, al-Bidaya wa’l-Nihaya.',
  'Modern science citations — Hubble (1929), Burbidge et al. (1957), Purkinje (1823), Galton (1892), Planck 2018.',
]

export default function Miracles() {
  const [category, setCategory] = useState<Category>('all')
  const [openId, setOpenId] = useState<string | null>('quran-challenge')

  const visible = useMemo(
    () => (category === 'all' ? MIRACLES : MIRACLES.filter((m) => m.category === category)),
    [category],
  )
  const featured = MIRACLES[0]

  return (
    <div className="islam-fade miracles-page">
      <section className="miracle-science" aria-labelledby="miracle-science-title">
        <div className="science-hero miracle-science-hero">
          <Starfield />
          <div className="science-hero-text">
            <span className="islam-eyebrow">NAMETS · Islam Center · Quran &amp; Science</span>
            <h2 id="miracle-science-title">Signs in the heavens and the earth</h2>
            <p>
              “Indeed, in the creation of the heavens and the earth and the alternation of
              night and day are signs for people of understanding” (3:190). These cards set
              verses beside what observatories and laboratories later measured — offered as
              reflection, with sources named, not as claims beyond their evidence.
            </p>
            <div className="miracle-science-actions">
              <Link to="/islam/quran" className="islam-btn primary">
                <Icon name="book-open" size={15} /> Read the verses
              </Link>
              <Link to="/islam/quran/history" className="islam-btn ghost light">
                <Icon name="clock" size={15} /> How the Qur’an came to us
              </Link>
              <a href="#miracle-gallery" className="islam-btn ghost light">
                <Icon name="sparkle" size={15} /> Explore the miracles
              </a>
            </div>
          </div>
          <div className="miracle-science-orbit" aria-hidden="true">
            <span className="orbit-ring ring-a" />
            <span className="orbit-ring ring-b" />
            <span className="orbit-star star-a">✦</span>
            <span className="orbit-star star-b">✧</span>
            <span className="orbit-star star-c">✦</span>
          </div>
        </div>

        <div className="miracle-science-head">
          <div>
            <span className="islam-eyebrow">Verses &amp; observations</span>
            <h3>Where revelation invites us to look</h3>
          </div>
          <p>
            Nine short reflections pairing a Qur’anic verse with a later scientific
            observation — each one sourced, and each one offered for study rather than
            as a proof that compels faith.
          </p>
        </div>

        <ScienceTopicCards />
        <ScienceSourcesNote />
      </section>

      <div className="miracle-divider" aria-hidden="true">
        <span />
        <strong>۞</strong>
        <span />
      </div>

      <section className="miracle-hero">
        <span className="miracle-hero-star" aria-hidden="true">۞</span>
        <div className="miracle-hero-copy">
          <span className="islam-eyebrow">NAMETS · Islam Center · Miracles</span>
          <h2>
            Signs in the horizons,<br />
            <em>and within ourselves.</em>
          </h2>
          <p>
            The Qur’an calls its own verses “signs” (ayat). This gallery collects the clearest
            miracles of the Qur’an and the Prophet ﷺ — with the verse, the source, and a note
            on how to read each claim honestly.
          </p>
          <div className="miracle-hero-actions">
            <a href="#miracle-gallery" className="islam-btn primary">
              <Icon name="sparkle" size={16} /> Browse the gallery
            </a>
            <Link to="/islam/studyhub" className="islam-btn ghost light">
              <Icon name="graduation" size={16} /> Study Hub
            </Link>
            <Link to="/islam/quran" className="islam-btn ghost light">
              <Icon name="book-open" size={16} /> Read the Qur’an
            </Link>
          </div>
        </div>
        <div className="miracle-hero-ayah" dir="rtl" lang="ar">
          <span>سَنُرِيهِمْ آيَاتِنَا فِي الْآفَاقِ وَفِي أَنفُسِهِمْ</span>
          <small>“We will show them Our signs in the horizons and within themselves.” — 41:53</small>
        </div>
      </section>

      <section className="miracle-pillars" aria-label="Three ways to approach the signs">
        {PILLARS.map((p) => (
          <article key={p.title} className="miracle-pillar">
            <span className="miracle-pillar-ico"><Icon name={p.icon} size={19} /></span>
            <h3>{p.title}</h3>
            <p>{p.text}</p>
            <Link to={p.href} className="miracle-pillar-link">
              {p.cta} <Icon name="arrow-right" size={13} />
            </Link>
          </article>
        ))}
      </section>

      <section className="miracle-featured" aria-label="Featured sign">
        <div className="miracle-featured-ar" dir="rtl" lang="ar">{featured.arabic}</div>
        <div className="miracle-featured-copy">
          <span className="islam-chip gold">Featured · {featured.ref}</span>
          <h3>{featured.title}</h3>
          <p className="miracle-featured-verse">{featured.verse}</p>
          <p>{featured.body}</p>
          <p className="miracle-featured-reflect"><strong>Reflect:</strong> {featured.reflection}</p>
        </div>
      </section>

      <div id="miracle-gallery" className="miracle-toolbar">
        <div className="miracle-toolbar-head">
          <span className="islam-eyebrow">The gallery</span>
          <h3>Explore the signs</h3>
        </div>
        <div className="miracle-filters" role="tablist" aria-label="Filter miracles by category">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={category === c.id}
              className={`miracle-filter${category === c.id ? ' active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              <Icon name={c.icon} size={15} />
              <span>{c.label}</span>
              <small>
                {c.id === 'all' ? MIRACLES.length : MIRACLES.filter((m) => m.category === c.id).length}
              </small>
            </button>
          ))}
        </div>
      </div>

      <div className="miracle-grid">
        {visible.map((m) => {
          const open = openId === m.id
          return (
            <article key={m.id} className={`miracle-card${open ? ' open' : ''}`}>
              <button
                type="button"
                className="miracle-card-head"
                aria-expanded={open}
                aria-controls={`miracle-body-${m.id}`}
                onClick={() => setOpenId(open ? null : m.id)}
              >
                <span className="miracle-card-tag">{CATEGORIES.find((c) => c.id === m.category)?.label}</span>
                <h3>{m.title}</h3>
                <span className="miracle-card-ref">{m.ref}</span>
                <span className="miracle-card-toggle" aria-hidden="true">
                  <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} />
                </span>
              </button>
              {m.arabic && open && (
                <div className="miracle-card-ar" dir="rtl" lang="ar">{m.arabic}</div>
              )}
              <div id={`miracle-body-${m.id}`} className="miracle-card-body" hidden={!open}>
                <p className="miracle-card-verse">{m.verse}</p>
                <p>{m.body}</p>
                <p className="miracle-card-reflect"><strong>Reflect:</strong> {m.reflection}</p>
                <p className="miracle-card-source"><Icon name="info" size={12} /> {m.source}</p>
              </div>
            </article>
          )
        })}
      </div>

      {visible.length === 0 && (
        <div className="islam-empty">
          <strong>No entries in this category yet</strong>
          <p>Choose another filter to keep exploring.</p>
        </div>
      )}

      <section className="miracle-note" aria-labelledby="miracle-read-title">
        <div className="miracle-note-head">
          <span className="miracle-note-ico"><Icon name="scale" size={20} /></span>
          <div>
            <h3 id="miracle-read-title">How to read a miracle claim</h3>
            <p>Three simple habits keep reflection honest and grounded.</p>
          </div>
        </div>
        <div className="miracle-note-grid">
          <article>
            <strong>1 · Read the verse in context</strong>
            <p>Every citation here points to its surah and ayah. Read the surrounding passage before drawing a conclusion — the Qur’an explains itself in context.</p>
          </article>
          <article>
            <strong>2 · Separate text from theory</strong>
            <p>Where modern science is quoted, it is offered as a lens for reflection, not as the thing that proves the verse. The text stands on its own.</p>
          </article>
          <article>
            <strong>3 · Weigh the source</strong>
            <p>Prophetic reports are cited with their collection and number. Historical and scientific claims can be checked in the source register below.</p>
          </article>
        </div>
      </section>

      <section className="miracle-sources" aria-labelledby="miracle-sources-title">
        <h3 id="miracle-sources-title">Sources & further reading</h3>
        <ul>
          {SOURCES.map((s) => <li key={s}>{s}</li>)}
        </ul>
        <div className="miracle-sources-links">
          <Link to="/islam/sources" className="islam-btn primary">
            Full source register <Icon name="arrow-right" size={14} />
          </Link>
          <Link to="/islam/quran/history" className="islam-btn ghost">
            History of the Qur’an
          </Link>
          <Link to="/islam/quran/science" className="islam-btn ghost">
            Quran &amp; Science
          </Link>
        </div>
      </section>
    </div>
  )
}
