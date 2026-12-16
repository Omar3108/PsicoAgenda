import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_INSTALL_KEY = 'psicoagenda_pwa_install_dismissed'

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const isIos = /iPad|iPhone|iPod/.test(ua)
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)
  return isIos && isSafari
}

export function PwaBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  const [offline, setOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_INSTALL_KEY) === '1'
    } catch {
      return false
    }
  })
  const [standalone] = useState<boolean>(() => isStandaloneMode())
  const [iosSafari] = useState<boolean>(() => isIosSafari())

  useEffect(() => {
    const onOffline = () => setOffline(true)
    const onOnline = () => setOffline(false)
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as BeforeInstallPromptEvent)
    }

    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    window.addEventListener('beforeinstallprompt', onBeforeInstall)

    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
    }
  }, [])

  function dismissInstall() {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISS_INSTALL_KEY, '1')
    } catch {
      // ignore storage errors
    }
  }

  async function handleInstall() {
    if (!installEvent) return
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    if (choice.outcome === 'accepted') {
      setInstallEvent(null)
    }
  }

  const showAndroidInstall = !standalone && !dismissed && installEvent !== null
  const showIosTip = !standalone && !dismissed && iosSafari && installEvent === null

  if (!offline && !needRefresh && !showAndroidInstall && !showIosTip) {
    return null
  }

  return (
    <div className="mb-5 space-y-2">
      {offline && (
        <div className="rounded-2xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-4 py-3 text-xs font-medium text-[var(--amber-text)] flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-[var(--amber-text)] shrink-0" />
          <span>Sin conexión a internet. Mostrando interfaz y datos en caché.</span>
        </div>
      )}

      {needRefresh && (
        <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-xs font-medium text-[var(--accent-text)] flex items-center justify-between gap-3">
          <span>Hay una nueva versión de PsicoAgenda disponible.</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              className="ui-btn-secondary rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
            >
              Luego
            </button>
            <button
              type="button"
              onClick={() => void updateServiceWorker(true)}
              className="ui-btn-primary rounded-lg px-3 py-1.5 text-[11px] font-semibold"
            >
              Actualizar
            </button>
          </div>
        </div>
      )}

      {showAndroidInstall && (
        <div className="ui-card rounded-2xl px-4 py-3 text-xs text-[var(--text-secondary)] flex items-center justify-between gap-3">
          <span>Instala PsicoAgenda en tu teléfono para abrirla como app.</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={dismissInstall}
              className="rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              Ocultar
            </button>
            <button
              type="button"
              onClick={() => void handleInstall()}
              className="ui-btn-primary rounded-lg px-3 py-1.5 text-[11px] font-semibold"
            >
              Instalar app
            </button>
          </div>
        </div>
      )}

      {showIosTip && (
        <div className="ui-card rounded-2xl px-4 py-3 text-xs text-[var(--text-secondary)] flex items-center justify-between gap-3">
          <span>
            En iPhone/iPad: toca <strong className="text-[var(--text-main)]">Compartir</strong> y luego{' '}
            <strong className="text-[var(--text-main)]">Agregar a inicio</strong> para instalarla.
          </span>
          <button
            type="button"
            onClick={dismissInstall}
            className="rounded-lg px-2 py-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
