import { Link, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Courses from './pages/Courses'
import Events from './pages/Events'
import Announcements from './pages/Announcements'
import Profile from './pages/Profile'
import Signup from './pages/Signup'

export default function App() {
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">NAMETS</Link>
        <nav>
          <Link to="/courses">Courses</Link>
          <Link to="/events">Events</Link>
          <Link to="/announcements">Announcements</Link>
          <Link to="/profile">Profile</Link>
          <Link to="/login" className="cta">Sign in</Link>
        </nav>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/courses" element={<Courses />} />
          <Route path="/events" element={<Events />} />
          <Route path="/announcements" element={<Announcements />} />
          <Route path="/profile" element={<Profile />} />
        </Routes>
      </main>
    </>
  )
}
