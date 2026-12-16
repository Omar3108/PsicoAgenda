import { useCallback, useEffect, useState, type RefObject } from 'react'

export interface PopoverCoords {
  top: number
  left: number
  width: number
  placement: 'bottom' | 'top'
}

interface UsePopoverPositionOptions {
  open: boolean
  triggerRef: RefObject<HTMLElement | null>
  minWidth?: number
  maxHeight?: number
  matchTriggerWidth?: boolean
  align?: 'left' | 'right'
}

export function usePopoverPosition({
  open,
  triggerRef,
  minWidth = 220,
  maxHeight = 320,
  matchTriggerWidth = false,
  align = 'left',
}: UsePopoverPositionOptions): PopoverCoords | null {
  const [coords, setCoords] = useState<PopoverCoords | null>(null)

  const update = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const margin = 12
    const gap = 6

    const width = matchTriggerWidth
      ? Math.max(rect.width, Math.min(minWidth, vw - margin * 2))
      : Math.min(Math.max(minWidth, rect.width), vw - margin * 2)

    let left = align === 'right' ? rect.right - width : rect.left
    if (left + width > vw - margin) {
      left = vw - margin - width
    }
    if (left < margin) {
      left = margin
    }

    const spaceBelow = vh - rect.bottom - margin
    const spaceAbove = rect.top - margin
    const placement: 'bottom' | 'top' =
      spaceBelow < Math.min(maxHeight, 260) && spaceAbove > spaceBelow ? 'top' : 'bottom'

    const top = placement === 'bottom' ? rect.bottom + gap : rect.top - gap

    setCoords({ top, left, width, placement })
  }, [triggerRef, minWidth, maxHeight, matchTriggerWidth, align])

  useEffect(() => {
    if (!open) return
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, update])

  return open ? coords : null
}
