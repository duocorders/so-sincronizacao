import { useStore } from 'zustand'
import type { Snapshot } from '@/modules/engine'
import type { ReproducaoState, ReproducaoStore } from '@/modules/reproducao/store'

export interface RepView extends ReproducaoState {
  atual: Snapshot
  noFim: boolean
  bloqueada: (t: number) => boolean
  status: (t: number) => string
}

/** Estado completo da reprodução + derivados usados pelas telas (equivalente às props calculadas de `Reproducao`). */
export function useRep(store: ReproducaoStore): RepView {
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
