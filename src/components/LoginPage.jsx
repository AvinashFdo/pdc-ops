import { useMsal } from '@azure/msal-react'
import { loginRequest } from '../auth/authConfig'
import { useIsMobile } from '../hooks/useIsMobile'

export default function LoginPage() {
  const { instance } = useMsal()
  const isMobile = useIsMobile()

  const handleLogin = () => {
    instance.loginRedirect(loginRequest).catch(console.error)
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100vh', background: '#F1F5F9'
    }}>
      <div style={{
        background: 'white',
        borderRadius: isMobile ? 0 : 12,
        padding: isMobile ? '32px 24px' : '48px 40px',
        boxShadow: isMobile ? 'none' : '0 4px 24px rgba(0,0,0,0.08)',
        textAlign: 'center',
        width: isMobile ? '100%' : '90%',
        maxWidth: isMobile ? 'none' : 400,
      }}>
        {/* Logo */}
        <img src="/favicon.png" alt="Logo" style={{ height: 56, marginBottom: 20 }} />

        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#0C4A6E', margin: '0 0 6px' }}>
          PDC Operations Manual
        </h1>
        <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 32px' }}>
          Sign in with your NEXT Education Microsoft account to continue
        </p>

        <button onClick={handleLogin} style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          gap: 10, width: '100%', padding: '12px 20px',
          background: '#0078D4', color: 'white', border: 'none',
          borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600
        }}>
          <svg width="20" height="20" viewBox="0 0 21 21" fill="none">
            <rect x="1" y="1" width="9" height="9" fill="#F25022"/>
            <rect x="11" y="1" width="9" height="9" fill="#7FBA00"/>
            <rect x="1" y="11" width="9" height="9" fill="#00A4EF"/>
            <rect x="11" y="11" width="9" height="9" fill="#FFB900"/>
          </svg>
          Sign in with Microsoft
        </button>

        <p style={{ fontSize: 11, color: '#94A3B8', marginTop: 24 }}>
          Only @nexteducationgroup.com and affiliated domain accounts are permitted
        </p>
      </div>
    </div>
  )
}