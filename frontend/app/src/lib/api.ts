import { accessToken } from './supabase'

export interface Page<T> {
  count: number
  results: T[]
}

async function get<T>(path: string, auth = false): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (auth) {
    const token = await accessToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  const res = await fetch(`/api/v1${path}`, { headers })
  if (!res.ok) throw new Error(`API ${res.status}`)
  return (await res.json()) as T
}

export interface Course {
  id: number
  name: string
  slug: string
  description?: string
}

export interface EventItem {
  id: number
  title: string
  slug: string
  start_datetime: string
  location: string
}

export interface Announcement {
  id: number
  title: string
  slug: string
  content?: string
}

export interface Me {
  id: number
  email: string
  first_name: string
  last_name: string
  kind: string
}

export const api = {
  courses: () => get<Page<Course>>('/courses'),
  events: () => get<Page<EventItem>>('/events'),
  announcements: () => get<Page<Announcement>>('/announcements'),
  me: () => get<Me>('/me', true),
}

export interface HeroSlide {
  id: number
  title: string
  subtitle: string
  desktop_image: string
  mobile_image: string
  primary_text: string
  primary_url: string
  secondary_text: string
  secondary_url: string
}

export interface HomePayload {
  hero_slides: HeroSlide[]
  prayer: Record<string, string> | null
  pinned_announcements: { id: number; title: string; slug: string; content: string }[]
  featured_event: EventItem | null
  upcoming_events: EventItem[]
  upcoming_sessions: { id: number; title: string; course: string; date: string; start_time: string; location: string }[]
  recent_lost_found: { id: number; title: string; location: string }[]
}

export const apiHome = () => get<HomePayload>('/home')
