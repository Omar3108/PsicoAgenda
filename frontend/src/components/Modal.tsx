import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: string
  subtitle?: string
  headerContent?: ReactNode
  footer?: ReactNode
  size?: 'md' | 'lg' | 'xl'
  zIndexClass?: string
  disableEscape?: boolean
  ariaLabel?: string
  children: ReactNode
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-xl',
  xl: 'sm:max-w-2xl',
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  headerContent,
  footer,
  size = 'lg',
  zIndexClass = 'z-50',
  disableEscape = false,
  ariaLabel,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [open])

  useEffect(() => {
    if (!open || disableEscape) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, disableEscape, onClose])

  if (!open) return null

  return createPortal(
    <div
      className={`ui-backdrop fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[4px] p-2.5 sm:p-6`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title ?? 'Ventana modal'}
    >
      <div
        className={`ui-modal-frame ui-sheet w-full ${SIZE_CLASSES[size]} rounded-[22px] sm:rounded-[26px] max-h-[90dvh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile sheet handle cue */}
        <div aria-hidden="true" className="sm:hidden flex justify-center pt-2.5 pb-0.5 bg-[var(--bg-surface)]">
          <span className="h-1 w-9 rounded-full bg-[var(--border-strong)]/80" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 sm:px-6 py-4 shrink-0">
          {headerContent ? (
            <div className="min-w-0 flex-1">{headerContent}</div>
          ) : (
            <div className="min-w-0">
              {title && (
                <h2 className="text-base sm:text-lg font-extrabold tracking-[-0.015em] text-[var(--text-main)] leading-snug">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)] leading-relaxed">
                  {subtitle}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="ui-btn-secondary flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)]"
            aria-label="Cerrar"
          >
            <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="sheet-scroll flex-1 px-5 sm:px-6 py-5 bg-[var(--bg-surface)]">
          {children}
        </div>

        {/* Fixed Footer */}
        {footer && (
          <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 px-5 sm:px-6 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
