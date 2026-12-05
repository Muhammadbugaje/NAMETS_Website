import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

  if (!supabase) {
    return <p>Sign-in is not configured on this deployment yet.</p>
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase!.auth.signInWithPassword({ email, password })
    if (error) setMessage(error.message)
    else navigate('/profile')
  }

  async function google() {
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/app/profile` },
    })
    if (error) setMessage(error.message)
  }

  return (
    <section className="auth">
      <h1>Sign in</h1>
      <form onSubmit={submit}>
        <input type="email" placeholder="Email" value={email}
               onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password" value={password}
               onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit">Sign in</button>
      </form>
      <button className="google" onClick={google}>Continue with Google</button>
      <p><Link to="/signup">New here? Create an account</Link></p>
      {message && <p className="error">{message}</p>}
    </section>
  )
}
