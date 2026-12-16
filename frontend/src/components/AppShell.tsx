import type { ReactNode } from 'react'
import { useAuth } from '../context/authContext'
import type { AppSection } from '../types/auth'
import { PwaBanner } from './PwaBanner'
import { ThemeToggleButton } from './ThemeToggleButton'

interface AppShellProps {
  activeSection: AppSection
  onSelectSection: (section: AppSection) => void
  children: ReactNode
}

const NAV_ITEMS: { id: AppSection; label: string; icon: ReactNode }[] = [
  {
    id: 'agenda',
    label: 'Agenda',
    icon: (
      <svg className="h-[19px] w-[19px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
        />
      </svg>
    ),
  },
  {
    id: 'pacientes',
    label: 'Pacientes',
    icon: (
      <svg className="h-[19px] w-[19px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
    ),
  },
  {
    id: 'cobros',
    label: 'Cobros',
    icon: (
      <svg className="h-[19px] w-[19px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
  },
  {
    id: 'resumen',
    label: 'Resumen',
    icon: (
      <svg className="h-[19px] w-[19px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
        />
      </svg>
    ),
  },
]

function getInitials(name?: string | null): string {
  if (!name) return 'PS'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function AppShell({ activeSection, onSelectSection, children }: AppShellProps) {
  const { user, logout } = useAuth()
  const initials = getInitials(user?.nombre)

  return (
    <div className="min-h-dvh bg-[var(--bg-app)] text-[var(--text-main)] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-68 md:flex-col md:fixed md:inset-y-0 border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
        {/* Brand */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-[var(--border-subtle)]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-xs">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-extrabold tracking-tight text-[var(--text-main)] leading-tight">
              PsicoAgenda
            </p>
            <p className="text-[11px] font-medium text-[var(--text-muted)]">Consultorio clínico</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`group w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.98] ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] font-bold border border-[var(--border-subtle)] shadow-[var(--shadow-xs)]'
                    : 'border border-transparent text-[var(--text-secondary)] font-medium hover:bg-[var(--bg-hover)]/70 hover:text-[var(--text-main)]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`transition-colors duration-150 ${
                      active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-main)]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </span>
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </nav>

        {/* User Footer */}
        <div className="p-3.5 border-t border-[var(--border-subtle)] space-y-2.5">
          <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-surface)]/75 border border-[var(--border-subtle)] px-3 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[11px] font-bold text-[var(--accent-text)]">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--text-main)] truncate">{user?.nombre}</p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <ThemeToggleButton />
            </div>
            <button
              type="button"
              onClick={logout}
              className="ui-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
              title="Cerrar sesión"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
              <span>Salir</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-20 safe-pt flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-xs">
            <svg className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight text-[var(--text-main)] leading-tight">
              PsicoAgenda
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">{user?.nombre}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggleButton compact />
          <button
            type="button"
            onClick={logout}
            className="ui-btn-secondary inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
          >
            Salir
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-68 pb-24 md:pb-10">
        <div className="mx-auto max-w-5xl px-4 py-5 sm:px-7 sm:py-7">
          <PwaBanner />
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 safe-pb border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="grid grid-cols-4 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] transition-[color,transform] duration-150 active:scale-95 ${
                  active
                    ? 'text-[var(--accent-text)] font-bold'
                    : 'text-[var(--text-muted)] font-medium'
                }`}
              >
                <span
                  className={`rounded-full px-3.5 py-1 transition-[background-color,color] duration-180 ${
                    active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : ''
                  }`}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
