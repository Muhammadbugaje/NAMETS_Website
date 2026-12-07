import AuthForm from '../components/AuthForm'
import AuthShell from '../components/AuthShell'

export default function Signup() {
  return (
    <AuthShell>
      <AuthForm initialMode="signup" fullPage />
    </AuthShell>
  )
}
