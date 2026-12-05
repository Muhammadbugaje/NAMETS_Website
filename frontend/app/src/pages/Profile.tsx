import { useEffect, useState } from 'react'
import { Me, api } from '../lib/api'
import { supabase } from '../lib/supabase'

export default function Profile() {
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.me().then(setMe).catch((e) => setError(String(e)))
  }, [])

  async function signOut() {
    await supabase?.auth.signOut()
    setMe(null)
  }

  if (error) return <p className="error">Please sign in to view your profile. ({error})</p>
  if (!me) return <p>Loading…</p>
  return (
    <section>
      <h1>Profile</h1>
      <p>{me.first_name} {me.last_name}</p>
      <p>{me.email}</p>
      <p>Account type: {me.kind}</p>
      <button onClick={signOut}>Sign out</button>
    </section>
  )
}
