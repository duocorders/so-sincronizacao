import { useMemo } from 'react'
import { useAppStore } from '@/modules/app/store'
import { createSimulacaoStore } from '@/modules/simulacao/store'
import { BarraLateral } from './BarraLateral'
import { BarraSuperior } from './BarraSuperior'
import { ExecucaoView } from './ExecucaoView'
import { StatusChip } from './StatusChip'
import s from './telas.module.css'

export function ContentView() {
  const { versao, modo, setVersao, setModo } = useAppStore()
  // Uma store nova a cada troca de versão/modo (equivalente ao `.id(...)` do SwiftUI).
  const sim = useMemo(() => createSimulacaoStore(versao, { semente: 1 }), [versao])

  return (
    <div className={s.app}>
      <BarraLateral selecao={versao} onSelecionar={setVersao} />
      <main className={s.detalhe}>
        <BarraSuperior versao={versao} modo={modo} onModo={setModo} status={<StatusChip sim={sim} />} />
        <ExecucaoView key={`${versao}-${modo}`} sim={sim} />
      </main>
    </div>
  )
}
