import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/authContext'
import { ApiError } from '../lib/api'
import { ThemeToggleButton } from './ThemeToggleButton'

const CLINICAL_PILLARS = [
  {
    title: 'Agenda clínica y recordatorios',
    detail: 'Citas individuales o recurrentes, reprogramación ágil y aviso directo por WhatsApp.',
  },
  {
    title: 'Cuenta corriente multimoneda',
    detail: 'Pagos en USD y bolívares con tasa oficial del BCV o Binance congelada al instante.',
  },
  {
    title: 'Cierres ejecutivos en un clic',
    detail: 'Estados de cuenta por paciente en PDF y libros contables exportables a Excel.',
  },
]

export function LoginScreen() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email.trim(), password)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('No se pudo conectar con el servidor. Verifica que el backend esté activo.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-dvh bg-[var(--bg-shell)] text-[var(--text-main)] flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient soft radial highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 -translate-x-1/2 h-96 w-[44rem] rounded-full opacity-50 blur-3xl"
        style={{
          background: 'radial-gradient(circle, var(--accent-soft) 0%, transparent 72%)',
        }}
      />

      <div className="fixed top-4 right-4 safe-pt z-20">
        <ThemeToggleButton />
      </div>

      <div className="ui-bezel ui-view-enter relative z-10 w-full max-w-[440px] lg:max-w-[940px] rounded-[28px] shadow-[var(--shadow-workspace)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-[23px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          {/* Editorial Clinical Showcase (Desktop) */}
          <section className="hidden lg:flex lg:col-span-6 relative flex-col justify-between p-9 text-white overflow-hidden bg-[#18433a] dark:bg-[#0d2620]">
            {/* Crisp geometric architectural lines */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.11]"
              viewBox="0 0 480 560"
              fill="none"
            >
              <circle cx="420" cy="70" r="190" stroke="currentColor" strokeWidth="1" />
              <circle cx="420" cy="70" r="130" stroke="currentColor" strokeWidth="1" />
              <line x1="0" y1="430" x2="480" y2="430" stroke="currentColor" strokeWidth="1" />
              <line x1="64" y1="0" x2="64" y2="560" stroke="currentColor" strokeWidth="1" />
            </svg>

            <div className="relative z-10">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/14 border border-white/20 backdrop-blur-xs shadow-xs">
                  <svg aria-hidden="true" className="h-5 w-5 text-emerald-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8 7V3m8 4V3m-9 7h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 15l1.8 1.8 3.4-3.6" />
                  </svg>
                </span>
                <div>
                  <p translate="no" className="text-base font-extrabold tracking-tight text-white">
                    PsicoAgenda
                  </p>
                  <p className="text-xs text-emerald-100/75">Consultorio privado</p>
                </div>
              </div>

              <h1 className="font-serif-editorial mt-9 text-[30px] font-medium leading-[1.18] tracking-[-0.02em] text-white">
                Tu consulta clínica y administrativa, en completo orden.
              </h1>
              <p className="mt-3 text-xs leading-relaxed text-emerald-100/80 max-w-sm">
                Diseñada para sustituir hojas manuales con control exacto de sesiones, tarifas en divisas y respaldos contables.
              </p>
            </div>

            <div className="relative z-10 mt-10 space-y-3.5">
              {CLINICAL_PILLARS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shrink-0" aria-hidden="true" />
                    <p className="text-xs font-bold text-white">{item.title}</p>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-emerald-100/75 pl-3.5">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Authentication Form Panel */}
          <section className="lg:col-span-6 p-7 sm:p-9 lg:p-10 flex flex-col justify-center">
            {/* Mobile-only Brand Header */}
            <div className="flex lg:hidden items-center gap-3.5 mb-6 select-none">
              <div className="ui-brand-mark flex h-11 w-11 items-center justify-center rounded-2xl text-white">
                <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 7h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 15l1.8 1.8 3.4-3.6" />
                </svg>
              </div>
              <div>
                <h1 translate="no" className="text-xl font-extrabold tracking-[-0.02em] text-[var(--text-main)]">
                  PsicoAgenda
                </h1>
                <p className="text-xs font-medium text-[var(--text-muted)]">Espacio clínico y financiero</p>
              </div>
            </div>

            <div className="select-none">
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-[var(--text-main)]">
                Acceso al consultorio
              </h2>
              <p className="mt-1.5 text-[13px] text-[var(--text-secondary)] leading-relaxed">
                Ingresa tus credenciales privadas para gestionar tu agenda, pacientes y cobros del día.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Correo electrónico
                </label>
                <div className="ui-input-group flex items-center rounded-xl px-3.5">
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.9}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    spellCheck={false}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="doctora@consultorio.com…"
                    className="w-full min-w-0 bg-transparent px-2.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Contraseña
                </label>
                <div className="ui-input-group flex items-center rounded-xl px-3.5">
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.9}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-w-0 bg-transparent px-2.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] transition-colors"
                  >
                    {showPassword ? (
                      <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                        />
                      </svg>
                    ) : (
                      <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--rose-text)]"
                >
                  <svg aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="ui-btn-primary group w-full rounded-xl px-4 py-3 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed mt-2"
              >
                <span>{submitting ? 'Ingresando…' : 'Iniciar sesión'}</span>
                {!submitting && (
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                )}
              </button>
            </form>

            <div className="mt-7 pt-5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)] select-none">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                Acceso privado cifrado
              </span>
              <span>PWA instalable</span>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
