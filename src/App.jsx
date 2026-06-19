import { useEffect, useState } from 'react'
import { useMsal, useIsAuthenticated } from '@azure/msal-react'
import { InteractionStatus } from '@azure/msal-browser'
import axios from 'axios'
import LoginPage from './components/LoginPage'
import UsersPage from './pages/UsersPage'
import ManualPage from './pages/ManualPage'
import { API_URL } from './auth/authConfig'
import { useIsMobile } from './hooks/useIsMobile'

export default function App() {
  const { instance, accounts, inProgress } = useMsal()
  const isAuthenticated = useIsAuthenticated()

  const [appUser, setAppUser]           = useState(null)
  const [userLoading, setUserLoading]   = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const [currentView, setCurrentView] = useState(
    window.location.pathname === '/users' ? 'users' : 'manual'
  )

  // handle MSAL redirect on first load
  useEffect(() => {
    instance.handleRedirectPromise().catch(console.error)
  }, [instance])

  // once authenticated, look up this user in the DB
  useEffect(() => {
    if (!isAuthenticated) return
    if (accounts.length === 0) return

    const fetchUser = async () => {
      const email = accounts[0]?.username

      if (!email) {
        setAccessDenied(true)
        setUserLoading(false)
        return
      }

      try {
        const { data } = await axios.get(`${API_URL}/users`)
        const match = data.find(
          u => u.email.toLowerCase() === email.toLowerCase() && u.active
        )
        if (match) setAppUser(match)
        else setAccessDenied(true)
      } catch (err) {
        console.error('Failed to fetch users:', err)
        setAccessDenied(true)
      } finally {
        setUserLoading(false)
      }
    }

    fetchUser()
  }, [isAuthenticated, accounts, instance])

  const handleSignOut = () => {
    instance.clearCache()
    window.location.href = window.location.origin
  }

  useEffect(() => {
    const handler = (e) => setCurrentView(e.state?.view || 'manual')
    window.addEventListener('popstate', handler)
    return () => window.removeEventListener('popstate', handler)
  }, [])

  function handleNav(view) {
    const path = view === 'users' ? '/users' : '/'
    window.history.pushState({ view }, '', path)
    setCurrentView(view)
  }

  // ── MSAL interaction in progress ─────────────────────────────────────────
  if (
    inProgress === InteractionStatus.Startup ||
    inProgress === InteractionStatus.HandleRedirect
  ) {
    return <Splash message="Signing you in…" />
  }

  // ── not authenticated ────────────────────────────────────────────────────
  if (!isAuthenticated) return <LoginPage />

  // ── looking up user record ───────────────────────────────────────────────
  if (userLoading || (!appUser && !accessDenied)) {
    return <Splash message="Verifying your access…" />
  }

  // ── account not in PDC system ────────────────────────────────────────────
  if (accessDenied) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: '#F1F5F9',
      }}>
        <div style={{
          background: '#fff', borderRadius: 12, padding: '48px 40px',
          boxShadow: '0 4px 24px rgba(0,0,0,0.08)', textAlign: 'center',
          maxWidth: 420, width: '90%',
        }}>
          <div style={{ fontSize: 48, marginBottom: 16, userSelect: 'none' }}>🔒</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#0C4A6E', margin: '0 0 12px' }}>
            Access Denied
          </h2>
          <p style={{ fontSize: 14, color: '#64748B', margin: '0 0 28px', lineHeight: 1.6 }}>
            Your account is not registered in the PDC system.
            Please contact your administrator.
          </p>
          <button
            onClick={handleSignOut}
            style={{
              padding: '10px 28px', background: '#0C4A6E', color: '#fff',
              border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Sign Out
          </button>
        </div>
      </div>
    )
  }

  // ── authenticated + authorized ───────────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', background: '#F1F5F9' }}>
      <NavBar
        user={appUser}
        currentView={currentView}
        onNav={handleNav}
        onSignOut={handleSignOut}
      />
      <div style={{ paddingTop: 56 }}>
        {currentView === 'users' && appUser.role === 'Admin'
          ? <UsersPage />
          : <ManualPage currentUser={appUser} />
        }
      </div>
    </div>
  )
}

// ── Splash ────────────────────────────────────────────────────────────────────
function Splash({ message }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100vh', gap: 14,
      background: '#F1F5F9', color: '#64748B', fontSize: 14,
    }}>
      <div style={{
        width: 28, height: 28, borderRadius: '50%',
        border: '3px solid #CBD5E1', borderTopColor: '#0C4A6E',
        animation: 'spin 0.75s linear infinite',
      }} />
      {message}
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

// ── NavBar ────────────────────────────────────────────────────────────────────
function NavBar({ user, currentView, onNav, onSignOut }) {
  const isAdmin = user?.role === 'Admin'
  const isMobile = useIsMobile()

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, height: 56,
      background: '#FFFFFF', display: 'flex', alignItems: 'center',
      padding: '0 1.5rem', gap: '0.875rem', zIndex: 1000,
      borderBottom: '1px solid #E2E8F0',
    }}>
      {/* logo + wordmark */}
      <button
        onClick={() => onNav('manual')}
        style={{
          display: 'flex', alignItems: 'center', gap: '0.625rem',
          background: 'none', border: 'none', cursor: 'pointer', padding: 0,
        }}
      >
        <img src="/favicon.png" alt="PDC" style={{ height: 24, width: 24, objectFit: 'contain' }} />
        <div>
          <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#1E293B', lineHeight: 1.25 }}>
            PDC Operations Manual
          </div>
          {!isMobile && (
            <div style={{ fontSize: '0.58rem', color: '#64748B', letterSpacing: '0.1em', fontWeight: 600 }}>
              PREPARE · DELIVER · CLOSE
            </div>
          )}
        </div>
      </button>

      <div style={{ flex: 1 }} />

      {/* admin-only nav */}
      {isAdmin && (
        isMobile ? (
          <button
            onClick={() => onNav(currentView === 'users' ? 'manual' : 'users')}
            style={{
              padding: '0.35rem 0.6rem',
              background: currentView === 'users' ? '#0C4A6E' : '#1E293B',
              border: '1px solid transparent',
              borderRadius: '0.4rem', color: '#fff',
              fontSize: '1.1rem', cursor: 'pointer', lineHeight: 1,
            }}
            title="Users"
          >👥</button>
        ) : (
          <NavBtn
            label="Users"
            active={currentView === 'users'}
            onClick={() => onNav(currentView === 'users' ? 'manual' : 'users')}
          />
        )
      )}

      {/* user identity */}
      <div style={{ textAlign: 'right', lineHeight: 1 }}>
        {!isMobile && (
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#1E293B' }}>
            {user?.name}
          </div>
        )}
        <div style={{
          display: 'inline-block', marginTop: isMobile ? 0 : 3,
          fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.04em',
          padding: '0.1rem 0.45rem', borderRadius: '9999px',
          background: isAdmin ? '#F59E0B' : '#3B82F6',
          color: isAdmin ? '#1E293B' : '#fff',
        }}>
          {user?.role?.toUpperCase()}
        </div>
      </div>

      {/* sign out */}
      <button
        onClick={onSignOut}
        style={{
          padding: '0.35rem 0.875rem',
          background: '#1E293B',
          border: '1px solid transparent',
          borderRadius: '0.4rem', color: '#fff',
          fontSize: '0.78rem', fontWeight: 500, cursor: 'pointer',
        }}
      >
        Sign Out
      </button>
    </div>
  )
}

function NavBtn({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '0.35rem 0.875rem',
        background: active ? '#0C4A6E' : '#1E293B',
        border: '1px solid transparent',
        borderRadius: '0.4rem', color: '#fff',
        fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
      }}
    >
      {label}
    </button>
  )
}

