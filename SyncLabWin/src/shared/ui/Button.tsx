import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from './Icon'
import s from './ui.module.css'

type Variante = 'padrao' | 'proeminente' | 'verde' | 'destrutivo' | 'plano'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icone?: string
  variante?: Variante
  /** Ícone em cima e texto embaixo (equivalente ao `RotuloEmbaixo`). */
  rotuloEmbaixo?: boolean
  grande?: boolean
  children?: ReactNode
}

export function Button({ icone, variante = 'padrao', rotuloEmbaixo, grande, children, className, ...resto }: ButtonProps) {
  const classes = [
    s.botao,
    variante !== 'padrao' ? s[variante] : '',
    rotuloEmbaixo ? s.rotuloEmbaixo : '',
    grande ? s.grande : '',
    className ?? '',
  ].join(' ')
  return (
    <button type="button" className={classes} {...resto}>
      {icone && <Icon name={icone} size={rotuloEmbaixo ? 15 : 14} />}
      {children !== undefined && <span className={s.botaoTexto}>{children}</span>}
    </button>
  )
}
