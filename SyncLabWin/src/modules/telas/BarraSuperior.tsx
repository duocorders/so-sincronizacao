import type { ReactNode } from 'react'
import { PROBLEMAS, VERSOES, type VersaoId } from '@/modules/engine'
import { BotaoComoUsar } from './BotaoComoUsar'
import s from './telas.module.css'

export function BarraSuperior({ versao, status }: { versao: VersaoId; status: ReactNode }) {
  const v = VERSOES[versao]
  return (
    <header className={s.toolbar}>
      <div style={{ minWidth: 0 }}>
        <div className={s.titulo}>{PROBLEMAS[v.problema].titulo}</div>
        <div className={s.subtitulo}>{v.titulo}</div>
      </div>
      <div className={s.toolbarDireita}>
        {status}
        <BotaoComoUsar />
      </div>
    </header>
  )
}
