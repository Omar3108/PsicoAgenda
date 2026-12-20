import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../context/authContext'
import { apiFetch } from '../lib/api'
import type { AppSection } from '../types/auth'
import type { TasaBcv } from '../types/clinica'
import { PwaBanner } from './PwaBanner'
import { ThemeToggleButton } from './ThemeToggleButton'

interface AppShellProps {
  activeSection: AppSection
  onSelectSection: (section: AppSection) => void
  children: ReactNode
}

const SECTION_META: Record<AppSection, { label: string; summary: string }> = {
  agenda: {
    label: 'Agenda clínica',
    summary: 'Consultas programadas, asistencia y recordatorios',
  },
  pacientes: {
    label: 'Directorio de pacientes',
    summary: 'Expedientes administrativos y estado de cuenta corriente',
  },
  cobros: {
    label: 'Cobros y tasas',
    summary: 'Registro multimoneda con tasa congelada por operación',
  },
  resumen: {
    label: 'Resumen contable',
    summary: 'Indicadores financieros y exportación ejecutiva',
  },
}

const NAV_ITEMS: { id: AppSection; label: string; hint: string; icon: ReactNode }[] = [
  {
    id: 'agenda',
    label: 'Agenda',
    hint: 'Citas y horarios',
    icon: (
      <svg aria-hidden="true" className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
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
    hint: 'Fichas y saldos',
    icon: (
      <svg aria-hidden="true" className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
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
    hint: 'Pagos y tasas BCV',
    icon: (
      <svg aria-hidden="true" className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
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
    hint: 'Cierres Excel y PDF',
    icon: (
      <svg aria-hidden="true" className="h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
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

function BrandCalendarEmblem({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const boxClass = size === 'sm' ? 'h-9 w-9 rounded-xl' : 'h-10 w-10 rounded-xl'
  const iconClass = size === 'sm' ? 'h-[18px] w-[18px]' : 'h-5 w-5'
  return (
    <span className={`ui-brand-mark inline-flex ${boxClass} shrink-0 items-center justify-center text-white`}>
      <svg aria-hidden="true" className={iconClass} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 7V3m8 4V3m-9 7h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 15l1.8 1.8 3.4-3.6" />
      </svg>
    </span>
  )
}

export function AppShell({ activeSection, onSelectSection, children }: AppShellProps) {
  const { user, logout } = useAuth()
  const initials = getInitials(user?.nombre)
  const [tasaHeader, setTasaHeader] = useState<TasaBcv | null>(null)
  const [todayFormatted] = useState<string>(() =>
    new Date().toLocaleDateString('es-VE', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    }),
  )

  useEffect(() => {
    let cancelled = false
    apiFetch<TasaBcv>('/tasas-bcv/actual')
      .then((data) => {
        if (!cancelled) setTasaHeader(data)
      })
      .catch(() => {
        // silent fallback if offline or not yet initialized
      })
    return () => {
      cancelled = true
    }
  }, [activeSection])

  const meta = SECTION_META[activeSection]

  return (
    <div className="min-h-dvh bg-[var(--bg-shell)] text-[var(--text-main)] flex flex-col md:flex-row">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        Saltar al contenido principal
      </a>

      {/* Desktop Architectural Sidebar */}
      <aside className="hidden md:flex md:w-66 md:flex-col md:fixed md:inset-y-0 bg-[var(--bg-sidebar)] select-none">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-5 pt-6 pb-5">
          <BrandCalendarEmblem />
          <div className="min-w-0">
            <p
              translate="no"
              className="text-[16px] font-extrabold tracking-[-0.02em] text-[var(--text-main)] leading-tight"
            >
              PsicoAgenda
            </p>
            <p className="text-[11px] font-medium text-[var(--text-muted)]">Gestión clínica privada</p>
          </div>
        </div>

        {/* Navigation */}
        <nav aria-label="Navegación principal" className="flex-1 px-3.5 py-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectSection(item.id)}
                className={`group w-full flex items-center justify-between rounded-2xl px-3 py-2.5 text-left transition-[background-color,color,border-color,box-shadow,transform] duration-150 active:scale-[0.985] ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)]'
                    : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]/70 hover:text-[var(--text-main)]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors duration-150 ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                        : 'bg-[var(--bg-surface)]/55 text-[var(--text-muted)] group-hover:text-[var(--text-main)]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-[13px] leading-tight ${active ? 'font-bold' : 'font-semibold'}`}>
                      {item.label}
                    </span>
                    <span className="block text-[10.5px] text-[var(--text-muted)] truncate mt-0.5">
                      {item.hint}
                    </span>
                  </span>
                </span>
                {active && (
                  <span className="h-2 w-2 rounded-full bg-[var(--accent)] shrink-0" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </nav>

        {/* BCV Quick Ticker in Sidebar */}
        {tasaHeader && (
          <div className="mx-3.5 mb-3 rounded-2xl bg-[var(--bg-surface)]/70 border border-[var(--border-subtle)] px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-[var(--text-muted)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                Tasa BCV USD
              </span>
              <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                {tasaHeader.fecha}
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <p className="text-sm font-extrabold tabular-nums text-[var(--text-main)]">
                Bs. {tasaHeader.tasaUsdVes.toFixed(2)}
              </p>
              <button
                type="button"
                onClick={() => onSelectSection('cobros')}
                className="text-[10.5px] font-semibold text-[var(--accent-text)] hover:underline"
              >
                Ver tasas
              </button>
            </div>
          </div>
        )}

        {/* User Profile & System Controls */}
        <div className="p-3.5 space-y-2">
          <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] px-3 py-2.5 shadow-[var(--shadow-xs)]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs font-extrabold text-[var(--accent-text)]">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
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
              <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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

      {/* Mobile Sticky Glass Header */}
      <header className="md:hidden sticky top-0 z-20 safe-pt flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-xl px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandCalendarEmblem size="sm" />
          <div className="min-w-0">
            <p
              translate="no"
              className="text-sm font-extrabold tracking-[-0.02em] text-[var(--text-main)] leading-tight"
            >
              PsicoAgenda
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {tasaHeader ? `BCV Bs. ${tasaHeader.tasaUsdVes.toFixed(2)}` : user?.nombre}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggleButton compact />
          <button
            type="button"
            onClick={logout}
            aria-label="Cerrar sesión"
            className="ui-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
          >
            <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
            <span>Salir</span>
          </button>
        </div>
      </header>

      {/* Main Architectural Workspace Canvas */}
      <div className="flex-1 md:pl-66 flex flex-col min-w-0">
        <main
          id="main-workspace"
          className="ui-workspace-canvas flex-1 md:my-2.5 md:mr-2.5 md:rounded-[24px] md:border md:border-[var(--border-subtle)] md:shadow-[var(--shadow-workspace)] pb-24 md:pb-10 flex flex-col"
        >
          {/* Desktop Workspace Top Status Bar */}
          <div className="hidden md:flex items-center justify-between gap-4 border-b border-[var(--border-subtle)]/80 px-7 py-3.5 select-none">
            <div className="flex items-center gap-2.5 min-w-0 text-xs">
              <span className="font-bold text-[var(--text-main)]">{meta.label}</span>
              <span aria-hidden="true" className="text-[var(--border-strong)]">
                /
              </span>
              <span className="text-[var(--text-muted)] truncate">{meta.summary}</span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-semibold capitalize text-[var(--text-secondary)]">
                <svg aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                {todayFormatted}
              </span>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[1120px] px-4 py-5 sm:px-7 sm:py-6 flex-1">
            <PwaBanner />
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 safe-pb border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-xl"
      >
        <div className="grid grid-cols-4 px-2 py-1.5 gap-1">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectSection(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-[11px] transition-[color,transform] duration-150 active:scale-95 ${
                  active
                    ? 'text-[var(--accent-text)] font-bold'
                    : 'text-[var(--text-muted)] font-medium'
                }`}
              >
                <span
                  className={`rounded-full px-4 py-1 transition-[background-color,color,box-shadow] duration-180 ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
                      : ''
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
