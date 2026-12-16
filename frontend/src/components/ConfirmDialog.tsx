import { Modal } from './Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="md"
      zIndexClass="z-[70]"
      title={title}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="ui-btn-secondary flex-1 sm:flex-none sm:min-w-28 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`flex-1 sm:flex-none sm:min-w-32 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50 ${
              tone === 'danger' ? 'ui-btn-danger' : 'ui-btn-primary'
            }`}
          >
            {loading ? 'Procesando...' : confirmLabel}
          </button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{description}</p>
    </Modal>
  )
}
