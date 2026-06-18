import { useEffect } from 'react'
import { useMsal, useIsAuthenticated } from '@azure/msal-react'
import { InteractionStatus } from '@azure/msal-browser'
import LoginPage from './components/LoginPage'

export default function App() {
  const { instance, inProgress } = useMsal()
  const isAuthenticated = useIsAuthenticated()

  useEffect(() => {
    instance.handleRedirectPromise().catch(console.error)
  }, [instance])

  if (inProgress === InteractionStatus.Startup ||
      inProgress === InteractionStatus.HandleRedirect) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', color: '#64748B', fontSize: 14
      }}>
        Signing you in…
      </div>
    )
  }

  if (!isAuthenticated) return <LoginPage />

  return (
    <div style={{ padding: 40, color: '#0C4A6E' }}>
      <h2>✅ Logged in — PDC app loading soon</h2>
    </div>
  )
}