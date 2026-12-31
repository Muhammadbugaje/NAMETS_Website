import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation, useParams } from 'react-router-dom'
import Layout from './components/Layout'
import { ExcoProfileProvider } from './lib/excoProfile'
import Dashboard from './pages/Dashboard'
import Guide from './pages/Guide'
import { AuthProvider } from './lib/auth'
import { registerOfflineWorker } from './lib/offline'
import { initBrowserNotifications } from './lib/notify'
import { AuthModalProvider } from './components/SignInModal'
import ErrorBoundary from './components/ErrorBoundary'
import MotionLayer from './components/MotionLayer'
import PageLoading from './components/PageSkeleton'
import NotFound from './pages/NotFound'
import Home from './pages/Home'
import Login from './pages/Login'
import Courses from './pages/Courses'
import Academics from './pages/Academics'
import CourseDetail from './pages/CourseDetail'
import Tutorials from './pages/Tutorials'
import Islamiyya from './pages/Islamiyya'
import CBTHome from './pages/CBTHome'
import CBTTest from './pages/CBTTest'
import Library from './pages/Library'
import IslamiyyaRegister from './pages/IslamiyyaRegister'
import { EvaluateTutor, Exams, Materials } from './pages/academics/CoursePages'
import { ExamDetail, ExamsIndex } from './pages/ExamPages'
import Apply from './pages/Apply'
import { BookDetail, ForgotPassword, ResetPassword, Unsubscribe } from './pages/AccountPages'
import { BookingDetail, Bookings, FreeClaims, SellableFormDetail, SellableForms, ShopItemPage } from './pages/BusinessPages'
import Events from './pages/Events'
import EventDetail from './pages/EventDetail'
import Announcements from './pages/Announcements'
import AnnouncementDetail from './pages/AnnouncementDetail'
import Awards from './pages/Awards'
import { Privacy, Terms } from './pages/LegalPages'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Contact from './pages/Contact'
import Support from './pages/Support'
import LoaderPreview from './pages/LoaderPreview'
import AdminGate from './components/AdminGate'
import AdminMembers from './pages/AdminMembers'
import AdminTutorials from './pages/AdminTutorials'
import AdminData from './pages/AdminData'
import SubmitResource from './pages/SubmitResource'
import Signup from './pages/Signup'
import {
  About, ArticleDetail, Articles, DeveloperDetail, Developers, ExecutiveDetail, Executives, Gallery, GalleryDetail, LostFound,
  Magazines, Mosque, PatronDetail, Patrons, PrayerTimes, Questions,
} from './pages/PublicPages'
import {
  AskQuestion, Business, CompetitionResults, Donations, LostFoundDetail,
  IslamiyyaStatus, MagazineDetail, Resources,
} from './pages/MorePages'
/* Islam Center is code-split: its bundle only downloads when a /islam route
   is opened, keeping the main app's first paint unchanged. */
const IslamShell = lazy(() => import('./pages/islam/IslamShell'))
const IslamHub = lazy(() => import('./pages/islam/IslamHub'))
const QuranIndex = lazy(() => import('./pages/islam/Quran').then((m) => ({ default: m.QuranIndex })))
const QuranReader = lazy(() => import('./pages/islam/Quran').then((m) => ({ default: m.QuranReader })))
const QuranHistory = lazy(() => import('./pages/islam/QuranHistory'))
const QuranScience = lazy(() => import('./pages/islam/QuranScience'))
const HadithIndex = lazy(() => import('./pages/islam/Hadith').then((m) => ({ default: m.HadithIndex })))
const HadithCollectionPage = lazy(() => import('./pages/islam/Hadith').then((m) => ({ default: m.HadithCollectionPage })))
const HadithDetailPage = lazy(() => import('./pages/islam/Hadith').then((m) => ({ default: m.HadithDetailPage })))
const ProphetsIndex = lazy(() => import('./pages/islam/ProphetLanding').then((m) => ({ default: m.ProphetsIndex })))
const ProphetStoryPage = lazy(() => import('./pages/islam/StoryReader').then((m) => ({ default: m.ProphetStoryPage })))
const SirahPage = lazy(() => import('./pages/islam/SirahPage'))
const Miracles = lazy(() => import('./pages/islam/Miracles'))
const StudyHubPage = lazy(() => import('./pages/islam/StudyHubPage').then((m) => ({ default: m.StudyHubPage })))
const Duas = lazy(() => import('./pages/islam/Duas'))
const LearnIndex = lazy(() => import('./pages/islam/Learn').then((m) => ({ default: m.LearnIndex })))
const LearnPathPage = lazy(() => import('./pages/islam/Learn').then((m) => ({ default: m.LearnPathPage })))
const MemorizePage = lazy(() => import('./pages/islam/Memorize'))
const ModulePage = lazy(() => import('./pages/islam/ModulePage').then((m) => ({ default: m.ModulePage })))
const UnitPage = lazy(() => import('./pages/islam/UnitPage').then((m) => ({ default: m.UnitPage })))
const Sources = lazy(() => import('./pages/islam/Sources'))
const TutorCbt = lazy(() => import('./pages/TutorCbt'))
const TutorialVideos = lazy(() => import('./pages/TutorialVideos'))
const TutorialVideoDetail = lazy(() => import('./pages/TutorialVideos').then((m) => ({ default: m.TutorialVideoDetail })))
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
    registerOfflineWorker()
    initBrowserNotifications()
  }, [])
  if (pathname.replace(/\/$/, '') === '/loader-preview') return <LoaderPreview />
  return (
    <AuthProvider>
    <ErrorBoundary>
    <AuthModalProvider>
    <MotionLayer />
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
          <Route path="sirah" element={<SirahPage />} />
          <Route path="miracles" element={<Miracles />} />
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
}
