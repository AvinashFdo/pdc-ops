import { useEffect, useRef, useState } from 'react'
import { useMsal, useIsAuthenticated } from '@azure/msal-react'
import { InteractionStatus } from '@azure/msal-browser'
import axios from 'axios'
import LoginPage from './components/LoginPage'
import UsersPage from './pages/UsersPage'
import ManualPage from './pages/ManualPage'
import PrintPreview from './pages/PrintPreview'
import DashboardPage from './pages/DashboardPage'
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
  const [printView, setPrintView] = useState(window.location.pathname === '/print')
  const [dashboardView, setDashboardView] = useState(window.location.pathname === '/dashboard')
  const [defaultYear, setDefaultYear] = useState(null)
  const blockBackRef = useRef(null)

  // the year pick used to live in localStorage; remove it so old values cannot override the default
  useEffect(() => {
    try { localStorage.removeItem('pdc-selected-year') } catch { /* storage unavailable */ }
  }, [])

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
        if (match) {
          try {
            const { data: setting } = await axios.get(`${API_URL}/settings/default-year`)
            setDefaultYear(Number.isInteger(setting?.year) ? setting.year : null)
          } catch (err) {
            console.error('Failed to fetch default year:', err)
            setDefaultYear(null)
          }
          setAppUser(match)
          window.history.replaceState(null, '', '/')
          window.history.pushState(null, '', '/')
          window.history.replaceState(null, '', '/')
        } else setAccessDenied(true)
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
    if (blockBackRef.current) {
      window.removeEventListener('popstate', blockBackRef.current)
      blockBackRef.current = null
    }
    window.history.replaceState(null, '', '/')
    instance.clearCache()
    window.location.href = window.location.origin
  }

  useEffect(() => {
    if (!appUser) return
    const handler = (e) => {
      window.history.pushState(null, '', '/')
      if (e.state?.view === 'print') {
        setPrintView(true)
        setDashboardView(false)
      } else if (e.state?.view === 'dashboard') {
        setDashboardView(true)
        setPrintView(false)
      } else {
        setPrintView(false)
        setDashboardView(false)
        setCurrentView(e.state?.view || 'manual')
      }
    }
    blockBackRef.current = handler
    window.addEventListener('popstate', handler)
    return () => {
      window.removeEventListener('popstate', handler)
      blockBackRef.current = null
    }
  }, [appUser])

  function handleNav(view) {
    const path = view === 'users' ? '/users' : '/'
    window.history.pushState({ view }, '', path)
    setCurrentView(view)
    setPrintView(false)
    setDashboardView(false)
  }

  function handleTogglePrintView() {
    if (!printView) {
      window.history.pushState({ view: 'print' }, '', '/print')
      setPrintView(true)
      setDashboardView(false)
    } else {
      window.history.pushState({ view: 'manual' }, '', '/')
      setPrintView(false)
    }
  }

  function handleToggleDashboardView() {
    if (!dashboardView) {
      window.history.pushState({ view: 'dashboard' }, '', '/dashboard')
      setDashboardView(true)
      setPrintView(false)
    } else {
      window.history.pushState({ view: 'manual' }, '', '/')
      setDashboardView(false)
    }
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
        dashboardView={dashboardView}
        onNav={handleNav}
        onToggleDashboardView={handleToggleDashboardView}
        onSignOut={handleSignOut}
      />
      <div style={{ paddingTop: 56 }}>
        {printView
          ? <PrintPreview currentUser={appUser} defaultYear={defaultYear} onBack={() => { window.history.pushState({ view: 'manual' }, '', '/'); setPrintView(false) }} />
          : dashboardView && appUser.role === 'Admin'
            ? <DashboardPage currentUser={appUser} defaultYear={defaultYear} />
            : currentView === 'users' && appUser.role === 'Admin'
              ? <UsersPage />
              : <ManualPage currentUser={appUser} defaultYear={defaultYear} onTogglePrintView={handleTogglePrintView} />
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

// ── avatar helpers ────────────────────────────────────────────────────────────
const AVATAR_PALETTE = ['#0C4A6E', '#2E6FA3', '#C2622D', '#3A7D5B', '#7C3AED', '#BE185D']
function getInitials(name) {
  const parts = (name || '?').trim().split(/\s+/)
  return parts.length === 1
    ? parts[0][0].toUpperCase()
    : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}
function avatarColor(name) {
  let h = 0
  for (const c of (name || '')) h = (h * 31 + c.charCodeAt(0)) & 0xffff
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length]
}

// ── NavBar ────────────────────────────────────────────────────────────────────
function NavBar({ user, currentView, dashboardView, onNav, onToggleDashboardView, onSignOut }) {
  const isAdmin = user?.role === 'Admin'
  const isMobile = useIsMobile()

  const iconBtn = {
    background: 'none', border: 'none',
    color: '#1E293B', cursor: 'pointer',
    padding: '4px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  }

  return (
    <div className="pdc-print-hide" style={{
      position: 'fixed', top: 0, left: 0, right: 0, height: 56,
      background: '#FFFFFF', display: 'flex', alignItems: 'center',
      padding: '0 1.5rem', gap: '0.75rem', zIndex: 1000,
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
            <div style={{ fontSize: '0.58rem', color: '#64748B', letterSpacing: '0.2em', fontWeight: 600 }}>
              PLAN · DELIVER · CLOSE
            </div>
          )}
        </div>
      </button>

      <div style={{ flex: 1 }} />

            {/* admin-only: dashboard icon button */}
      {isAdmin && (
        <button
          onClick={onToggleDashboardView}
          title="Dashboard"
          style={{ ...iconBtn, ...(dashboardView ? { color: '#0C4A6E' } : {}) }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7"/>
            <rect x="14" y="3" width="7" height="7"/>
            <rect x="3" y="14" width="7" height="7"/>
            <rect x="14" y="14" width="7" height="7"/>
          </svg>
        </button>
      )}

      {/* admin-only: users icon button */}
      {isAdmin && (
        <button
          onClick={() => onNav(currentView === 'users' ? 'manual' : 'users')}
          title="User Management"
          style={iconBtn}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
        </button>
      )}

      {/* user card */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
        <div style={{
          width: 28, height: 28, borderRadius: '50%',
          background: avatarColor(user?.name),
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: '0.65rem',
          flexShrink: 0, userSelect: 'none',
        }}>
          {getInitials(user?.name)}
        </div>
        {!isMobile && (
          <div style={{ lineHeight: 1.25 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1E293B', whiteSpace: 'nowrap' }}>
              {user?.name}
            </div>
            <div style={{
              fontSize: '0.6rem', fontWeight: 600, textTransform: 'uppercase',
              letterSpacing: '0.05em', color: isAdmin ? '#F59E0B' : '#3B82F6',
            }}>
              {user?.role}
            </div>
          </div>
        )}
      </div>

      {/* sign out icon button */}
      <button onClick={onSignOut} title="Sign Out" style={iconBtn}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
          <polyline points="16 17 21 12 16 7"/>
          <line x1="21" y1="12" x2="9" y2="12"/>
        </svg>
      </button>
    </div>
  )
}

