import AuthForm from '../components/AuthForm'
import AuthShell from '../components/AuthShell'

export default function Login() {
  return (
    <AuthShell>
      <AuthForm initialMode="login" fullPage />
    </AuthShell>
  )
}
