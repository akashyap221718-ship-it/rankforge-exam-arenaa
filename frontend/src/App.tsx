import { useCallback, useEffect, useState } from 'react'
import AuthPage from './pages/AuthPage'
import Workspace from './pages/Workspace'
import { api } from './lib/api'

type Session = { authenticated: boolean; isAdmin?: boolean; csrfToken?: string; user?: { id: string; name: string; email: string; picture: string | null } }

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [error, setError] = useState('')
  const refresh = useCallback(() => {
    setError('')
    void api<Session>('/auth/me').then(setSession).catch((reason) => {
      setError(reason instanceof Error ? reason.message : 'Could not connect to the RankForge API.')
    })
  }, [])
  useEffect(refresh, [refresh])

  if (error) return <main className="grid min-h-screen place-items-center p-5"><section className="glass-panel max-w-lg p-8"><p className="font-mono text-xs uppercase tracking-widest text-indigo-700">RankForge connection</p><h1 className="mt-3 font-display text-2xl font-bold">Couldn’t check your sign-in</h1><p className="mt-2 text-sm leading-6 text-slate-600">{error}</p><button className="primary-btn mt-5" onClick={refresh}>Retry connection</button></section></main>
  if (!session) return <main className="grid min-h-screen place-items-center text-slate-600"><span className="size-6 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-700" aria-label="Loading"/></main>
  if (!session.authenticated) return <AuthPage />

  return <Workspace token={session.csrfToken} isAdmin={session.isAdmin === true} user={session.user} onSignOut={async () => {
    try { await api('/auth/logout', session.csrfToken, { method: 'POST' }); setSession({ authenticated: false }); history.replaceState({}, '', '/'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not sign out.') }
  }} />
}
