import { createContext, useContext } from 'react'

export type ToastTone = 'success' | 'error' | 'info'

export interface ToastInput {
  message: string
  tone?: ToastTone
  actionLabel?: string
  actionHref?: string
  onAction?: () => void
}

export interface ToastContextValue {
  showToast: (input: string | ToastInput) => void
}

export const ToastContext = createContext<ToastContextValue | undefined>(undefined)

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast debe usarse dentro de ToastProvider')
  }
  return ctx
}
