import { useState } from 'react'
import { AgendaView } from './components/AgendaView'
import { AppShell } from './components/AppShell'
import { CobrosView } from './components/CobrosView'
import { LoginScreen } from './components/LoginScreen'
import { PacientesView } from './components/PacientesView'
import { ResumenView } from './components/ResumenView'
import { AuthProvider } from './context/AuthProvider'
import { useAuth } from './context/authContext'
import { ThemeProvider } from './context/ThemeProvider'
import { ToastProvider } from './context/ToastProvider'
import type { AppSection } from './types/auth'

function AuthenticatedApp() {
  const { user, loading } = useAuth()
  const [section, setSection] = useState<AppSection>('agenda')

  if (loading) {
    return (
      <main className="min-h-dvh bg-[var(--bg-app)] text-[var(--text-secondary)] flex flex-col items-center justify-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-white shadow-sm animate-pulse">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
        <p className="text-xs font-semibold text-[var(--text-muted)]">Cargando PsicoAgenda...</p>
      </main>
    )
  }

  if (!user) {
    return <LoginScreen />
  }

  return (
    <AppShell activeSection={section} onSelectSection={setSection}>
      <div key={section} className="ui-view-enter">
        {section === 'agenda' ? (
          <AgendaView />
        ) : section === 'pacientes' ? (
          <PacientesView />
        ) : section === 'cobros' ? (
          <CobrosView />
        ) : (
          <ResumenView />
        )}
      </div>
    </AppShell>
  )
}

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AuthenticatedApp />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
