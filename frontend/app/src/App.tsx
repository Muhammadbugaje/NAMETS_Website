import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Login from './pages/Login'
import Courses from './pages/Courses'
import Academics from './pages/Academics'
import Events from './pages/Events'
import EventDetail from './pages/EventDetail'
import Announcements from './pages/Announcements'
import AnnouncementDetail from './pages/AnnouncementDetail'
import Profile from './pages/Profile'
import Signup from './pages/Signup'

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/academics" element={<Academics />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:slug" element={<EventDetail />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/announcements/:slug" element={<AnnouncementDetail />} />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </Layout>
  )
}
