import type { CSSProperties } from 'react'
import s from './ui.module.css'

interface Props {
  min: number
  max: number
  step?: number
  value: number
  onChange: (v: number) => void
  title?: string
  ariaLabel: string
  width?: number
  disabled?: boolean
}

export function Slider({ min, max, step = 1, value, onChange, title, ariaLabel, width, disabled }: Props) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0
  const estilo = { '--pct': `${pct}%`, width, flex: width ? 'none' : 1 } as CSSProperties
  return (
    <input
      type="range"
      className={s.slider}
      min={min}
      max={max}
      step={step}
      value={value}
      title={title}
      aria-label={ariaLabel}
      disabled={disabled}
      style={estilo}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}
