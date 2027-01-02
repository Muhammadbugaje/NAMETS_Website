import { Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import Layout from './components/Layout'
import { ExcoProfileProvider } from './lib/excoProfile'
import { AuthProvider } from './lib/auth'
import { registerOfflineWorker } from './lib/offline'
import { initBrowserNotifications } from './lib/notify'
import { AuthModalProvider } from './components/SignInModal'
import ErrorBoundary from './components/ErrorBoundary'
import MotionLayer from './components/MotionLayer'
import TuckAway from './components/TuckAway'
import GuideDock from './components/GuideDock'
import PageLoading from './components/PageSkeleton'
import PageTitle from './components/PageTitle'
import AdminGate from './components/AdminGate'
import NotFound from './pages/NotFound'
import { page, startLinkPreloading } from './lib/pages'
import { phone } from './native/phone'

/* Every page is its own download, so opening one never waits for the rest.
   The pattern lets a link start that download on hover or touch. */
const Dashboard = page(() => import('./pages/Dashboard'), 'default', '/dashboard')
const Guide = page(() => import('./pages/Guide'), 'default', '/guide')
const Home = page(() => import('./pages/Home'), 'default', '/')
const Login = page(() => import('./pages/Login'), 'default', '/login')
const Courses = page(() => import('./pages/Courses'), 'default', '/courses')
const Academics = page(() => import('./pages/Academics'), 'default', '/academics')
const Tutorials = page(() => import('./pages/Tutorials'), 'default', '/academics/tutorials')
const Islamiyya = page(() => import('./pages/Islamiyya'), 'default', '/academics/islamiyya')
const CBTHome = page(() => import('./pages/CBTHome'), 'default', '/academics/cbt')
const Library = page(() => import('./pages/Library'), 'default', '/academics/library')
const IslamiyyaRegister = page(() => import('./pages/IslamiyyaRegister'), 'default', '/academics/islamiyya/register')
const ExamsIndex = page(() => import('./pages/ExamPages'), 'ExamsIndex', '/academics/exams')
const ForgotPassword = page(() => import('./pages/AccountPages'), 'ForgotPassword', '/forgot-password')
const ResetPassword = page(() => import('./pages/AccountPages'), 'ResetPassword', '/reset-password')
const Unsubscribe = page(() => import('./pages/AccountPages'), 'Unsubscribe', '/unsubscribe')
const Bookings = page(() => import('./pages/BusinessPages'), 'Bookings', '/business/bookings')
const FreeClaims = page(() => import('./pages/BusinessPages'), 'FreeClaims', '/business/free-claims')
const SellableForms = page(() => import('./pages/BusinessPages'), 'SellableForms', '/business/forms')
const Events = page(() => import('./pages/Events'), 'default', '/events')
const Announcements = page(() => import('./pages/Announcements'), 'default', '/announcements')
const Awards = page(() => import('./pages/Awards'), 'default', '/awards')
const Privacy = page(() => import('./pages/LegalPages'), 'Privacy', '/privacy')
const Terms = page(() => import('./pages/LegalPages'), 'Terms', '/terms')
const Profile = page(() => import('./pages/Profile'), 'default', '/profile')
const Settings = page(() => import('./pages/Settings'), 'default', '/settings')
const Contact = page(() => import('./pages/Contact'), 'default', '/contact')
const Support = page(() => import('./pages/Support'), 'default', '/support')
const LoaderPreview = page(() => import('./pages/LoaderPreview'))
const AdminMembers = page(() => import('./pages/AdminMembers'), 'default', '/admin/members')
const AdminTutorials = page(() => import('./pages/AdminTutorials'), 'default', '/admin/tutorials')
const AdminData = page(() => import('./pages/AdminData'), 'default', '/admin/data')
const SubmitResource = page(() => import('./pages/SubmitResource'), 'default', '/resources/submit')
const Signup = page(() => import('./pages/Signup'), 'default', '/signup')
const About = page(() => import('./pages/PublicPages'), 'About', '/about')
const Articles = page(() => import('./pages/PublicPages'), 'Articles', '/articles')
const Developers = page(() => import('./pages/PublicPages'), 'Developers', '/developers')
const Executives = page(() => import('./pages/PublicPages'), 'Executives', '/executives')
const Gallery = page(() => import('./pages/PublicPages'), 'Gallery', '/gallery')
const LostFound = page(() => import('./pages/PublicPages'), 'LostFound', '/lostfound')
const Magazines = page(() => import('./pages/PublicPages'), 'Magazines', '/magazines')
const Mosque = page(() => import('./pages/PublicPages'), 'Mosque', '/mosque')
const Patrons = page(() => import('./pages/PublicPages'), 'Patrons', '/patrons')
const PrayerTimes = page(() => import('./pages/PublicPages'), 'PrayerTimes', '/prayer-times')
const Questions = page(() => import('./pages/PublicPages'), 'Questions', '/questions')
const AskQuestion = page(() => import('./pages/MorePages'), 'AskQuestion', '/ask')
const Business = page(() => import('./pages/MorePages'), 'Business', '/business')
const CompetitionResults = page(() => import('./pages/MorePages'), 'CompetitionResults', '/competition-results')
const Donations = page(() => import('./pages/MorePages'), 'Donations', '/donations')
const IslamiyyaStatus = page(() => import('./pages/MorePages'), 'IslamiyyaStatus', '/academics/islamiyya/status')
const Resources = page(() => import('./pages/MorePages'), 'Resources', '/resources')
const IslamShell = page(() => import('./pages/islam/IslamShell'), 'default', '/islam/*')
const IslamHub = page(() => import('./pages/islam/IslamHub'), 'default', '/islam')
const QuranIndex = page(() => import('./pages/islam/Quran'), 'QuranIndex', '/islam/quran')
const QuranHistory = page(() => import('./pages/islam/QuranHistory'), 'default', '/islam/quran/history')
const QuranScience = page(() => import('./pages/islam/QuranScience'), 'default', '/islam/quran/science')
const HadithIndex = page(() => import('./pages/islam/Hadith'), 'HadithIndex', '/islam/hadith')
const ProphetsIndex = page(() => import('./pages/islam/ProphetLanding'), 'ProphetsIndex', '/islam/prophets')
const Miracles = page(() => import('./pages/islam/Miracles'), 'default', '/islam/miracles')
const TajweedHome = page(() => import('./pages/islam/tajweed/TajweedHome'), 'default', '/islam/tajweed')
const Letters = page(() => import('./pages/islam/letters/Letters'), 'default', '/islam/letters')
const TajweedLesson = page(() => import('./pages/islam/tajweed/TajweedLesson'), 'default', '/islam/tajweed/:part/*')
const Leaderboard = page(() => import('./pages/islam/tajweed/Board'), 'default', '/islam/leaderboard')
const StudyHubPage = page(() => import('./pages/islam/StudyHubPage'), 'StudyHubPage', '/islam/studyhub')
const Duas = page(() => import('./pages/islam/Duas'), 'default', '/islam/duas')
const LearnIndex = page(() => import('./pages/islam/Learn'), 'LearnIndex', '/islam/learn')
const Sources = page(() => import('./pages/islam/Sources'), 'default', '/islam/sources')
const TutorCbt = page(() => import('./pages/TutorCbt'), 'default', '/tutor/cbt')
const TutorialVideos = page(() => import('./pages/TutorialVideos'), 'default', '/tutorial-videos')
const CourseDetail = page(() => import('./pages/CourseDetail'), 'default', '/academics/courses/:slug')
const CBTTest = page(() => import('./pages/CBTTest'), 'default', '/academics/cbt/:courseId')
const EvaluateTutor = page(() => import('./pages/academics/CoursePages'), 'EvaluateTutor', '/academics/courses/:slug/evaluate')
const Exams = page(() => import('./pages/academics/CoursePages'), 'Exams', '/academics/courses/:slug/exams')
const Materials = page(() => import('./pages/academics/CoursePages'), 'Materials', '/academics/courses/:slug/materials')
const ExamDetail = page(() => import('./pages/ExamPages'), 'ExamDetail', '/academics/exams/:id')
const Apply = page(() => import('./pages/Apply'), 'default', '/apply/:type')
const BookDetail = page(() => import('./pages/AccountPages'), 'BookDetail', '/academics/library/:id')
const BookingDetail = page(() => import('./pages/BusinessPages'), 'BookingDetail', '/business/bookings/:id')
const SellableFormDetail = page(() => import('./pages/BusinessPages'), 'SellableFormDetail', '/business/forms/:id')
const ShopItemPage = page(() => import('./pages/BusinessPages'), 'ShopItemPage', '/business/shop/:id')
const EventDetail = page(() => import('./pages/EventDetail'), 'default', '/events/:slug')
const AnnouncementDetail = page(() => import('./pages/AnnouncementDetail'), 'default', '/announcements/:slug')
const ArticleDetail = page(() => import('./pages/PublicPages'), 'ArticleDetail', '/articles/:slug')
const DeveloperDetail = page(() => import('./pages/PublicPages'), 'DeveloperDetail', '/developers/:slug')
const ExecutiveDetail = page(() => import('./pages/PublicPages'), 'ExecutiveDetail', '/executives/:slug')
const GalleryDetail = page(() => import('./pages/PublicPages'), 'GalleryDetail', '/gallery/:id')
const PatronDetail = page(() => import('./pages/PublicPages'), 'PatronDetail', '/patrons/:slug')
const LostFoundDetail = page(() => import('./pages/MorePages'), 'LostFoundDetail', '/lostfound/:id')
const MagazineDetail = page(() => import('./pages/MorePages'), 'MagazineDetail', '/magazines/:slug')
const QuranReader = page(() => import('./pages/islam/Quran'), 'QuranReader', '/islam/quran/:surah')
const HadithCollectionPage = page(() => import('./pages/islam/Hadith'), 'HadithCollectionPage', '/islam/hadith/:collection')
const ProphetStoryPage = page(() => import('./pages/islam/StoryReader'), 'ProphetStoryPage', '/islam/prophets/:slug')
const LearnPathPage = page(() => import('./pages/islam/Learn'), 'LearnPathPage', '/islam/learn/:slug')
const MemorizePage = page(() => import('./pages/islam/Memorize'), 'default', '/islam/memorize/:surah')
const ModulePage = page(() => import('./pages/islam/ModulePage'), 'ModulePage', '/islam/:moduleSlug')
const TutorialVideoDetail = page(() => import('./pages/TutorialVideos'), 'TutorialVideoDetail', '/tutorial-videos/:slug')
const HadithDetailPage = page(() => import('./pages/islam/Hadith'), 'HadithDetailPage', '/islam/hadith/:collection/:number')
const UnitPage = page(() => import('./pages/islam/UnitPage'), 'UnitPage', '/islam/lesson/:moduleSlug/:unitSlug')

/**
 * Former React studio routes now live inside the single legacy Django Exco
 * workspace at /dashboard/. Any stale SPA link or bookmark does a full-page
 * hand-off so there is exactly one executive dashboard.
 */
function studioTarget(pathname: string): string {
  const base = pathname.replace(/\/+$/, '') || '/'
  if (base === '/exco') return '/dashboard/'
  if (base === '/admin/support') return '/ict/support/'
  if (base === '/notifications') return '/dashboard/notifications/'
  if (base === '/messages') return '/dashboard/messages/'
  if (base === '/tasks') return '/dashboard/tasks/'
  if (base === '/settings-studio') return '/dashboard/settings/'
  if (base === '/islam-studio') return '/dashboard/islam-studio/'
  if (base === '/islam-studio/studyhub') return '/dashboard/islam-studio/?tab=studyhub'
  if (base.startsWith('/islam-studio/')) return '/dashboard/islam-studio/'
  if (base === '/executives-studio') return '/dashboard/executives/'
  if (base === '/roles-studio') return '/dashboard/roles/'
  if (base === '/cbt-studio') return '/dashboard/cbt-studio/'
  if (base === '/memos') return '/dashboard/memos/'
  if (base === '/memos/new') return '/dashboard/memos/new/'
  const memo = base.match(/^\/memos\/([^/]+)(\/edit)?$/)
  if (memo) return `/dashboard/memos/${memo[1]}${memo[2] || ''}/`
  return '/dashboard/'
}

function StudioRedirect() {
  const { pathname, search, hash } = useLocation()
  useEffect(() => {
    const target = studioTarget(pathname)
    let url = target
    if (search) {
      url += (url.includes('?') ? '&' : '?') + search.replace(/^\?/, '')
    }
    window.location.replace(url + hash)
  }, [pathname, search, hash])
  return <PageLoading label="Opening the NAMETS dashboard…" />
}

/** Only the two real application types; anything else is a mistyped link. */
function ApplyRoute() {
  const { type } = useParams()
  return type === 'tutor' || type === 'membership' ? <Apply /> : <NotFound />
}

/** Surah numbers run 1 to 114; do not quietly open a different surah. */
function SurahRoute() {
  const n = Number(useParams().surah)
  return Number.isInteger(n) && n >= 1 && n <= 114 ? <QuranReader /> : <NotFound />
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    // Offline recitation cache + in-page prayer/reminder notifications.
    if (!phone) registerOfflineWorker()
    initBrowserNotifications()
    return startLinkPreloading()
  }, [])
  if (pathname.replace(/\/$/, '') === '/loader-preview') return <LoaderPreview />
  const whole = (
    <AuthProvider>
    <ErrorBoundary>
    <AuthModalProvider>
    <PageTitle />
    <MotionLayer />
    <TuckAway />
    <GuideDock />
    <Layout>
      <ExcoProfileProvider>
      <Suspense fallback={<PageLoading label="Opening…" />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/academics" element={<Academics />} />
        <Route path="/academics/tutorials" element={<Tutorials />} />
        <Route path="/academics/islamiyya" element={<Islamiyya />} />
        <Route path="/academics/courses/:slug" element={<CourseDetail />} />
        <Route path="/academics/courses/:slug/materials" element={<Materials />} />
        <Route path="/academics/courses/:slug/exams" element={<Exams />} />
        <Route path="/academics/exams" element={<ExamsIndex />} />
        <Route path="/academics/exams/:id" element={<ExamDetail />} />
        <Route path="/academics/courses/:slug/evaluate" element={<EvaluateTutor />} />
        <Route path="/academics/cbt" element={<CBTHome />} />
        <Route path="/academics/cbt/:courseId" element={<CBTTest />} />
        <Route path="/academics/library" element={<Library />} />
        <Route path="/academics/islamiyya/register" element={<IslamiyyaRegister />} />
        <Route path="/academics/islamiyya/status" element={<IslamiyyaStatus />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:slug" element={<EventDetail />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/announcements/:slug" element={<AnnouncementDetail />} />
        <Route path="/awards" element={<Awards />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="*" element={<NotFound />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/support" element={<Support />} />
        <Route path="/admin/members" element={<AdminGate><AdminMembers /></AdminGate>} />
        <Route path="/admin/tutorials" element={<AdminGate><AdminTutorials /></AdminGate>} />
        <Route path="/admin/data" element={<AdminGate><AdminData /></AdminGate>} />
        <Route path="/admin/support" element={<StudioRedirect />} />
        {/* Exco workspace lives only inside the Django /dashboard/ shell. */}
        <Route path="/memos" element={<StudioRedirect />} />
        <Route path="/memos/*" element={<StudioRedirect />} />
        <Route path="/notifications" element={<StudioRedirect />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/exco" element={<StudioRedirect />} />
        <Route path="/exco/*" element={<StudioRedirect />} />
        <Route path="/messages" element={<StudioRedirect />} />
        <Route path="/messages/*" element={<StudioRedirect />} />
        <Route path="/tasks" element={<StudioRedirect />} />
        <Route path="/tasks/*" element={<StudioRedirect />} />
        <Route path="/islam-studio" element={<StudioRedirect />} />
        <Route path="/islam-studio/*" element={<StudioRedirect />} />
        <Route path="/settings-studio" element={<StudioRedirect />} />
        <Route path="/settings-studio/*" element={<StudioRedirect />} />
        <Route path="/executives-studio" element={<StudioRedirect />} />
        <Route path="/executives-studio/*" element={<StudioRedirect />} />
        <Route path="/roles-studio" element={<StudioRedirect />} />
        <Route path="/roles-studio/*" element={<StudioRedirect />} />
        <Route path="/cbt-studio" element={<StudioRedirect />} />
        <Route path="/cbt-studio/*" element={<StudioRedirect />} />
        <Route path="/tutor/cbt" element={<TutorCbt />} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/tutorial-videos" element={<TutorialVideos />} />
        <Route path="/tutorial-videos/:slug" element={<TutorialVideoDetail />} />
        <Route path="/about" element={<About />} />
        <Route path="/patrons" element={<Patrons />} />
        <Route path="/patrons/:slug" element={<PatronDetail />} />
        <Route path="/executives" element={<Executives />} />
        <Route path="/executives/:slug" element={<ExecutiveDetail />} />
        <Route path="/developers" element={<Developers />} />
        <Route path="/developers/:slug" element={<DeveloperDetail />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/questions" element={<Questions />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/gallery/:id" element={<GalleryDetail />} />
        <Route path="/lostfound" element={<LostFound />} />
        <Route path="/mosque" element={<Mosque />} />
        <Route path="/prayer-times" element={<PrayerTimes />} />
        <Route path="/articles" element={<Articles />} />
        <Route path="/articles/:slug" element={<ArticleDetail />} />
        <Route path="/magazines" element={<Magazines />} />
        <Route path="/business" element={<Business />} />
        <Route path="/business/shop/:id" element={<ShopItemPage />} />
        <Route path="/business/free-claims" element={<FreeClaims />} />
        <Route path="/business/bookings" element={<Bookings />} />
        <Route path="/business/bookings/:id" element={<BookingDetail />} />
        <Route path="/business/forms" element={<SellableForms />} />
        <Route path="/business/forms/:id" element={<SellableFormDetail />} />
        <Route path="/donations" element={<Donations />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/resources/submit" element={<SubmitResource />} />
        <Route path="/competition-results" element={<CompetitionResults />} />
        <Route path="/lostfound/:id" element={<LostFoundDetail />} />
        <Route path="/magazines/:slug" element={<MagazineDetail />} />
        <Route path="/ask" element={<AskQuestion />} />
        <Route path="/apply/:type" element={<ApplyRoute />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/unsubscribe" element={<Unsubscribe />} />
        <Route path="/academics/library/:id" element={<BookDetail />} />
        <Route path="/islam" element={<IslamShell />}>
          <Route index element={<IslamHub />} />
          <Route path="quran" element={<QuranIndex />} />
          <Route path="quran/history" element={<QuranHistory />} />
          <Route path="quran/science" element={<QuranScience />} />
          <Route path="quran/:surah" element={<SurahRoute />} />
          <Route path="hadith" element={<HadithIndex />} />
          <Route path="hadith/:collection" element={<HadithCollectionPage />} />
          <Route path="hadith/:collection/:number" element={<HadithDetailPage />} />
          <Route path="prophets" element={<ProphetsIndex />} />
          <Route path="prophets/:slug" element={<ProphetStoryPage />} />
          <Route path="sirah" element={<Navigate to="/islam/prophets/muhammad" replace />} />
          <Route path="miracles" element={<Miracles />} />
          <Route path="letters" element={<Letters />} />
          <Route path="tajweed" element={<TajweedHome />} />
          <Route path="tajweed/:part/*" element={<TajweedLesson />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="studyhub" element={<StudyHubPage />} />
          <Route path="duas" element={<Duas />} />
          <Route path="learn" element={<LearnIndex />} />
          <Route path="memorize/:surah" element={<MemorizePage />} />
          <Route path="learn/:slug" element={<LearnPathPage />} />
          <Route path="lesson/:moduleSlug/:unitSlug" element={<UnitPage />} />
          <Route path="sources" element={<Sources />} />
          <Route path=":moduleSlug" element={<ModulePage />} />
        </Route>
      </Routes>
      </Suspense>
      </ExcoProfileProvider>
    </Layout>
    </AuthModalProvider>
    </ErrorBoundary>
    </AuthProvider>
  )
  return phone ? <phone.PhoneRouter>{whole}</phone.PhoneRouter> : whole
}
