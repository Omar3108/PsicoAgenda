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
import type { AppSection } from './types/auth'

function AuthenticatedApp() {
  const { user, loading } = useAuth()
  const [section, setSection] = useState<AppSection>('agenda')

  if (loading) {
    return (
      <main className="min-h-dvh bg-[var(--bg-app)] text-[var(--text-secondary)] flex items-center justify-center">
        <p className="text-sm">Verificando sesión...</p>
      </main>
    )
  }

  if (!user) {
    return <LoginScreen />
  }

  return (
    <AppShell activeSection={section} onSelectSection={setSection}>
      {section === 'agenda' ? (
        <AgendaView />
      ) : section === 'pacientes' ? (
        <PacientesView />
      ) : section === 'cobros' ? (
        <CobrosView />
      ) : (
        <ResumenView />
      )}
    </AppShell>
  )
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AuthenticatedApp />
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
