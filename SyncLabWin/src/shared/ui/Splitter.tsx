import { useRef, useState, type ReactNode } from 'react'
import s from './ui.module.css'

interface Props {
  left: ReactNode
  right: ReactNode
  minLeft?: number
  minRight?: number
  initialRight?: number
}

/** Divisão redimensionável em duas colunas (equivalente ao `HSplitView`). */
export function Splitter({ left, right, minLeft = 440, minRight = 320, initialRight = 360 }: Props) {
  const [larguraDireita, setLarguraDireita] = useState(initialRight)
  const container = useRef<HTMLDivElement>(null)

  const iniciar = (e: React.PointerEvent) => {
    const el = container.current
    if (!el) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const mover = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const max = r.width - minLeft
      setLarguraDireita(Math.min(Math.max(r.right - ev.clientX, minRight), Math.max(minRight, max)))
    }
    const soltar = () => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  return (
    <div ref={container} className={s.splitter}>
      <div className={s.splitterLado} style={{ flex: 1, minWidth: minLeft }}>{left}</div>
      <div className={s.splitterAlca} onPointerDown={iniciar} role="separator" aria-orientation="vertical" />
      <div className={s.splitterLado} style={{ width: larguraDireita, minWidth: minRight, flex: 'none' }}>{right}</div>
    </div>
  )
}
