import { useEffect, useState } from 'react'
import { useAppStore } from '@/modules/app/store'
import type { VersaoId } from '@/modules/engine'
import { obterApi } from '@/modules/execucao-real/api'
import { createExecutorStore } from '@/modules/execucao-real/store'
import { BarraLateral } from './BarraLateral'
import { BarraSuperior } from './BarraSuperior'
import { ExecucaoView } from './ExecucaoView'
import { StatusChip } from './StatusChip'
import s from './telas.module.css'

/** Uma versão aberta. Desmontar (trocar de versão) encerra o programa C em execução. */
function Tela({ versao }: { versao: VersaoId }) {
  const [exec] = useState(() => createExecutorStore(versao, obterApi()))
  useEffect(() => () => exec.getState().descartar(), [exec])
  return (
    <>
      <BarraSuperior versao={versao} status={<StatusChip exec={exec} />} />
      <ExecucaoView exec={exec} />
    </>
  )
}

export function ContentView() {
  const { versao, setVersao } = useAppStore()
  return (
    <div className={s.app}>
      <BarraLateral selecao={versao} onSelecionar={setVersao} />
      <main className={s.detalhe}>
        {/* key: estado novo a cada troca de versão (equivalente ao `.id(...)` do SwiftUI). */}
        <Tela key={versao} versao={versao} />
      </main>
    </div>
  )
}
