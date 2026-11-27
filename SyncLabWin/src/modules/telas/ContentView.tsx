import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { useAppStore, type ModoExecucao } from '@/modules/app/store'
import type { VersaoId } from '@/modules/engine'
import { obterApi } from '@/modules/execucao-real/api'
import { createExecutorStore } from '@/modules/execucao-real/store'
import { createSimulacaoStore } from '@/modules/simulacao/store'
import { AvisoExecucaoReal } from './AvisoExecucaoReal'
import { BarraLateral } from './BarraLateral'
import { BarraSuperior } from './BarraSuperior'
import { BotaoRodarC } from './BotaoRodarC'
import { ConsoleC } from './ConsoleC'
import { ExecucaoView } from './ExecucaoView'
import { StatusChip } from './StatusChip'
import s from './telas.module.css'

interface TelaProps {
  versao: VersaoId
  modo: ModoExecucao
  onModo: (m: ModoExecucao) => void
}

function TelaSimulacao({ versao, modo, onModo }: TelaProps) {
  const [sim] = useState(() => createSimulacaoStore(versao, { semente: 1 }))
  return (
    <>
      <BarraSuperior versao={versao} modo={modo} onModo={onModo} status={<StatusChip sim={sim} />} />
      <ExecucaoView sim={sim} />
    </>
  )
}

/** Modo Execução real. Desmontar (trocar de versão ou de modo) encerra o programa C em execução. */
function TelaReal({ versao, modo, onModo }: TelaProps) {
  const [exec] = useState(() => createExecutorStore(versao, obterApi()))
  useEffect(() => () => exec.getState().descartar(), [exec])
  const rodando = useStore(exec, (st) => st.rodando)
  const sim = exec.getState().sim
  return (
    <>
      <BarraSuperior versao={versao} modo={modo} onModo={onModo} status={<StatusChip sim={sim} rodandoC={rodando} />} />
      <ExecucaoView
        sim={sim}
        real={{
          overlay: <AvisoExecucaoReal exec={exec} />,
          console: <ConsoleC exec={exec} />,
          acao: <BotaoRodarC exec={exec} />,
          rodarC: () => exec.getState().rodar(),
        }}
      />
    </>
  )
}

export function ContentView() {
  const { versao, modo, setVersao, setModo } = useAppStore()
  const Tela = modo === 'real' ? TelaReal : TelaSimulacao
  return (
    <div className={s.app}>
      <BarraLateral selecao={versao} onSelecionar={setVersao} />
      <main className={s.detalhe}>
        {/* key: store nova a cada troca de versão/modo (equivalente ao `.id(...)` do SwiftUI). */}
        <Tela key={`${versao}-${modo}`} versao={versao} modo={modo} onModo={setModo} />
      </main>
    </div>
  )
}
