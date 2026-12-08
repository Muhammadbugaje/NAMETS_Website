import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Notifications from './pages/Notifications'
import Settings from './pages/Settings'
import AdminMembers from './pages/AdminMembers'
import AdminData from './pages/AdminData'
import AdminTutorials from './pages/AdminTutorials'
import Guide from './pages/Guide'
import { AuthProvider } from './lib/auth'
import { AuthModalProvider } from './components/SignInModal'
import ErrorBoundary from './components/ErrorBoundary'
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

export default function App() {
  return (
    <AuthProvider>
    <ErrorBoundary>
    <AuthModalProvider>
    <Layout>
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
        <Route path="*" element={<NotFound />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/admin/members" element={<AdminMembers />} />
        <Route path="/admin/data" element={<AdminData />} />
        <Route path="/admin/tutorials" element={<AdminTutorials />} />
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
      </Routes>
    </Layout>
    </AuthModalProvider>
    </ErrorBoundary>
    </AuthProvider>
  )
}
