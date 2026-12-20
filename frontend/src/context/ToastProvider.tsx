import { useCallback, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastInput, type ToastTone } from './toastContext'

interface ToastItem {
  id: number
  message: string
  tone: ToastTone
  actionLabel?: string
  actionHref?: string
  onAction?: () => void
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const idRef = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback((input: string | ToastInput) => {
    const normalized: ToastInput =
      typeof input === 'string' ? { message: input, tone: 'success' } : input
    const id = ++idRef.current
    const item: ToastItem = {
      id,
      message: normalized.message,
      tone: normalized.tone ?? 'success',
      actionLabel: normalized.actionLabel,
      actionHref: normalized.actionHref,
      onAction: normalized.onAction,
    }
    setToasts((prev) => [...prev.slice(-2), item])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, normalized.actionLabel ? 6000 : 3800)
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto z-[90] flex flex-col items-end gap-2"
        >
          {toasts.map((t) => {
            const borderTone =
              t.tone === 'error'
                ? 'border-[var(--rose-border)]'
                : t.tone === 'info'
                  ? 'border-[var(--sky-border)]'
                  : 'border-[var(--accent-border)]'

            const badgeTone =
              t.tone === 'error'
                ? 'bg-[var(--rose-soft)] text-[var(--rose-text)] border-[var(--rose-border)]'
                : t.tone === 'info'
                  ? 'bg-[var(--sky-soft)] text-[var(--sky-text)] border-[var(--sky-border)]'
                  : 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]'

            return (
              <div
                key={t.id}
                className={`pointer-events-auto ui-popover w-full md:w-auto md:max-w-md rounded-2xl border bg-[var(--bg-surface)] px-3.5 py-2.5 flex items-center justify-between gap-3 ${borderTone}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${badgeTone}`}
                    aria-hidden="true"
                  >
                    {t.tone === 'error' ? (
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
                      </svg>
                    ) : t.tone === 'info' ? (
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01" />
                      </svg>
                    ) : (
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </span>
                  <p className="text-xs font-semibold text-[var(--text-main)] leading-snug">
                    {t.message}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {t.actionLabel && t.actionHref && (
                    <a
                      href={t.actionHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => dismiss(t.id)}
                      className="ui-btn-soft rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    >
                      {t.actionLabel}
                    </a>
                  )}
                  {t.actionLabel && t.onAction && !t.actionHref && (
                    <button
                      type="button"
                      onClick={() => {
                        t.onAction?.()
                        dismiss(t.id)
                      }}
                      className="ui-btn-soft rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    >
                      {t.actionLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => dismiss(t.id)}
                    aria-label="Cerrar notificación"
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] transition-colors"
                  >
                    <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </ToastContext.Provider>
  )
}
