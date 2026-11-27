import type { ReactNode } from 'react'
import s from './ui.module.css'

/** Cartão arredondado usado em todos os GroupBox (equivalente a `CartaoStyle`). */
export function GroupBox({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${s.groupbox} ${className ?? ''}`}>
      {title !== undefined && <div className={s.groupboxTitulo}>{title}</div>}
      {children}
    </section>
  )
}
