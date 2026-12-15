import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/authContext'
import { ApiError } from '../lib/api'
import { ThemeToggleButton } from './ThemeToggleButton'

export function LoginScreen() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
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
    <main className="min-h-dvh bg-[var(--bg-app)] text-[var(--text-main)] flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4 safe-pt">
        <ThemeToggleButton />
      </div>

      <div className="ui-card w-full max-w-md rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3.5 select-none">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-main)]">PsicoAgenda</h1>
            <p className="text-xs text-[var(--text-muted)]">Espacio clínico y financiero</p>
          </div>
        </div>

        <p className="mt-6 text-sm text-[var(--text-secondary)] leading-relaxed select-none">
          Bienvenida. Ingresa tus credenciales para acceder a tu agenda, pacientes y control de cobros.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@psicoagenda.local"
              className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5 text-xs text-[var(--rose-text)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="ui-btn-primary w-full rounded-xl px-4 py-3 text-sm font-semibold shadow-xs active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </form>
      </div>
    </main>
  )
}
