import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { ExcoProfileProvider } from './lib/excoProfile'
import Dashboard from './pages/Dashboard'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'
import ExcoExecutives from './pages/ExcoExecutives'
import Guide from './pages/Guide'
import { AuthProvider } from './lib/auth'
import { registerOfflineWorker } from './lib/offline'
import { initBrowserNotifications } from './lib/notify'
import { AuthModalProvider } from './components/SignInModal'
import ErrorBoundary from './components/ErrorBoundary'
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
import Profile from './pages/Profile'
import Contact from './pages/Contact'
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
const StudyHubPage = lazy(() => import('./pages/islam/StudyHubPage').then((m) => ({ default: m.StudyHubPage })))
const Duas = lazy(() => import('./pages/islam/Duas'))
const LearnIndex = lazy(() => import('./pages/islam/Learn').then((m) => ({ default: m.LearnIndex })))
const LearnPathPage = lazy(() => import('./pages/islam/Learn').then((m) => ({ default: m.LearnPathPage })))
const MemorizePage = lazy(() => import('./pages/islam/Memorize'))
const ModulePage = lazy(() => import('./pages/islam/ModulePage').then((m) => ({ default: m.ModulePage })))
const UnitPage = lazy(() => import('./pages/islam/UnitPage').then((m) => ({ default: m.UnitPage })))
const Sources = lazy(() => import('./pages/islam/Sources'))
const ExcoIslam = lazy(() => import('./pages/ExcoIslam'))
const CbtStudio = lazy(() => import('./pages/CbtStudio'))
const TutorCbt = lazy(() => import('./pages/TutorCbt'))
const ExcoRoles = lazy(() => import('./pages/ExcoRoles'))
const ExcoSettings = lazy(() => import('./pages/ExcoSettings'))
const MemoListPage = lazy(() => import('./pages/memos/MemoListPage'))
const MemoFormPage = lazy(() => import('./pages/memos/MemoFormPage'))
const MemoDetailPage = lazy(() => import('./pages/memos/MemoDetailPage'))
const ExcoHome = lazy(() => import('./pages/ExcoHome'))
const MessagesPage = lazy(() => import('./pages/MessagesPage'))
const TasksPage = lazy(() => import('./pages/TasksPage'))
const StudyHubStudio = lazy(() => import('./pages/StudyHubStudio'))
export default function App() {
  useEffect(() => {
    // Offline recitation cache + in-page prayer/reminder notifications.
    registerOfflineWorker()
    initBrowserNotifications()
  }, [])
  return (
    <AuthProvider>
    <ErrorBoundary>
    <AuthModalProvider>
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
        <Route path="/profile" element={<Profile />} />
        <Route path="/memos" element={<MemoListPage />} />
        <Route path="/memos/new" element={<MemoFormPage />} />
        <Route path="/memos/:id" element={<MemoDetailPage />} />
        <Route path="/memos/:id/edit" element={<MemoFormPage />} />
        <Route path="*" element={<NotFound />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/exco" element={<ExcoHome />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/islam-studio" element={<ExcoIslam />} />
        <Route path="/islam-studio/studyhub" element={<StudyHubStudio />} />
        <Route path="/settings-studio" element={<ExcoSettings />} />
        <Route path="/executives-studio" element={<ExcoExecutives />} />
        <Route path="/roles-studio" element={<ExcoRoles />} />
        <Route path="/cbt-studio" element={<CbtStudio />} />
        <Route path="/tutor/cbt" element={<TutorCbt />} />
        <Route path="/guide" element={<Guide />} />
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
        <Route path="/apply/:type" element={<Apply />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/unsubscribe" element={<Unsubscribe />} />
        <Route path="/academics/library/:id" element={<BookDetail />} />
        <Route path="/islam" element={<IslamShell />}>
          <Route index element={<IslamHub />} />
          <Route path="quran" element={<QuranIndex />} />
          <Route path="quran/history" element={<QuranHistory />} />
          <Route path="quran/science" element={<QuranScience />} />
          <Route path="quran/:surah" element={<QuranReader />} />
          <Route path="hadith" element={<HadithIndex />} />
          <Route path="hadith/:collection" element={<HadithCollectionPage />} />
          <Route path="hadith/:collection/:number" element={<HadithDetailPage />} />
          <Route path="prophets" element={<ProphetsIndex />} />
          <Route path="prophets/:slug" element={<ProphetStoryPage />} />
          <Route path="sirah" element={<SirahPage />} />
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
