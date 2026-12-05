import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Signup() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)

  if (!supabase) {
    return <p>Registration is not configured on this deployment yet.</p>
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase!.auth.signUp({ email, password })
    if (error) {
      setMessage(error.message)
      return
    }
    setDone(true)
    setMessage('Account created. Check your email to confirm, then sign in.')
  }

  return (
    <section className="auth">
      <h1>Create account</h1>
      <p>Anyone can register. Exco roles are assigned by an administrator.</p>
      <form onSubmit={submit}>
        <input type="email" placeholder="Email" value={email}
               onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password (min 8 characters)"
               value={password} minLength={8}
               onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit" disabled={done}>Sign up</button>
      </form>
      <p><Link to="/login">Already have an account? Sign in</Link></p>
      {message && <p className={done ? '' : 'error'}>{message}</p>}
    </section>
  )
}
