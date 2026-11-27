import { useEffect, useRef, type ReactNode } from 'react'
import s from './ui.module.css'

interface Props {
  open: boolean
  onClose: () => void
  anchor: ReactNode
  children: ReactNode
  width?: number
}

/** Popover ancorado abaixo de um botão; fecha com Esc ou clique fora. */
export function Popover({ open, onClose, anchor, children, width = 380 }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const fora = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('mousedown', fora)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('mousedown', fora)
      window.removeEventListener('keydown', esc)
    }
  }, [open, onClose])

  return (
    <div ref={ref} className={s.popoverAncora}>
      {anchor}
      {open && <div className={s.popover} style={{ width }} role="dialog">{children}</div>}
    </div>
  )
}
