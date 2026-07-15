import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { Login } from './components/Login'
import { Dashboard } from './components/Dashboard'
import { ClientsAdmin } from './components/ClientsAdmin'
import './App.css'

type View = 'dashboard' | 'clients'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<View>('dashboard')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  if (loading) return <div className="app-loading">Loading…</div>
  if (!session) return <Login />

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>Ventro Cycling</h1>
        <nav>
          <button
            type="button"
            className={view === 'dashboard' ? 'active' : ''}
            onClick={() => setView('dashboard')}
          >
            Dashboard
          </button>
          <button type="button" className={view === 'clients' ? 'active' : ''} onClick={() => setView('clients')}>
            Clients
          </button>
        </nav>
        <button type="button" className="signout" onClick={() => supabase.auth.signOut()}>
          Sign out
        </button>
      </header>
      <main>{view === 'dashboard' ? <Dashboard /> : <ClientsAdmin />}</main>
    </div>
  )
}

export default App
