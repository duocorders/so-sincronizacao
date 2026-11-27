import { useStore } from 'zustand'
import type { Snapshot } from '@/modules/engine'
import type { SimulacaoState, SimulacaoStore } from '@/modules/simulacao/store'

export interface SimView extends SimulacaoState {
  atual: Snapshot
  noFim: boolean
  bloqueada: (t: number) => boolean
  status: (t: number) => string
}

/** Estado completo da simulação + derivados usados pelas telas (equivalente às props calculadas de `Simulacao`). */
export function useSim(store: SimulacaoStore): SimView {
  const s = useStore(store)
  const atual = s.passos[s.indice]
  return {
    ...s,
    atual,
    noFim: s.indice === s.passos.length - 1,
    bloqueada: (t) => atual.bloqueadas.includes(t),
    status: (t) => atual.statusThreads[t] ?? '',
  }
}
