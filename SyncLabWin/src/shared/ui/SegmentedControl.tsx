import { Icon } from './Icon'
import s from './ui.module.css'

interface Opcao<T extends string> {
  value: T
  label: string
  icon: string
}

interface Props<T extends string> {
  value: T
  options: Opcao<T>[]
  onChange: (v: T) => void
  title?: string
}

export function SegmentedControl<T extends string>({ value, options, onChange, title }: Props<T>) {
  return (
    <div className={s.segmentado} role="radiogroup" title={title}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={`${s.segmento} ${o.value === value ? s.segmentoAtivo : ''}`}
          onClick={() => onChange(o.value)}
        >
          <Icon name={o.icon} size={13} />
          {o.label}
        </button>
      ))}
    </div>
  )
}
