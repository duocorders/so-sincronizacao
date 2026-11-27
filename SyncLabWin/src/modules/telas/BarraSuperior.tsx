import type { ReactNode } from 'react'
import { PROBLEMAS, VERSOES, type VersaoId } from '@/modules/engine'
import type { ModoExecucao } from '@/modules/app/store'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { BotaoComoUsar } from './BotaoComoUsar'
import s from './telas.module.css'

interface Props {
  versao: VersaoId
  modo: ModoExecucao
  onModo: (m: ModoExecucao) => void
  status: ReactNode
}

const MODOS: { value: ModoExecucao; label: string; icon: string }[] = [
  { value: 'real', label: 'Execução real (C)', icon: 'terminal' },
  { value: 'simulacao', label: 'Simulação passo a passo', icon: 'slider.horizontal.below.rectangle' },
]

export function BarraSuperior({ versao, modo, onModo, status }: Props) {
  const v = VERSOES[versao]
  return (
    <header className={s.toolbar}>
      <div style={{ minWidth: 0 }}>
        <div className={s.titulo}>{PROBLEMAS[v.problema].titulo}</div>
        <div className={s.subtitulo}>{v.titulo}</div>
      </div>
      <SegmentedControl value={modo} options={MODOS} onChange={onModo}
        title="Execução real roda o binário C; Simulação mostra passo a passo" />
      <div className={s.toolbarDireita}>
        {status}
        <BotaoComoUsar />
      </div>
    </header>
  )
}
