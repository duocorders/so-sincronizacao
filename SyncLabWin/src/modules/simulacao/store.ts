import { useEffect } from 'react'
import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { criarCenario, executar, type Snapshot, type VersaoId } from '@/modules/engine'

// Equivalente à classe `Simulacao` de Model.swift: lista de passos que a tela anima,
// vinda do motor simulado (com semente) ou do trace de uma execução real.

export interface SimulacaoState {
  versao: VersaoId
  passos: Snapshot[]
  indice: number
  tocando: boolean
  velocidade: number
  semente: number
  ehReal: boolean
  avancar(): void
  voltar(): void
  reiniciar(): void
  irParaFim(): void
  setIndice(i: number): void
  setTocando(b: boolean): void
  setVelocidade(v: number): void
  setSemente(s: number): void
  novaSemente(): void
  carregar(passos: Snapshot[], tocar: boolean): void
}

export type SimulacaoStore = StoreApi<SimulacaoState>
export type OrigemSimulacao = { semente: number } | { passos: Snapshot[] }

export const VELOCIDADE_MIN = 0.5
export const VELOCIDADE_MAX = 8

export function createSimulacaoStore(versao: VersaoId, origem: OrigemSimulacao): SimulacaoStore {
  const ehReal = 'passos' in origem
  const gerar = (semente: number) => executar(criarCenario(versao), semente)

  return createStore<SimulacaoState>((set, get) => ({
    versao,
    passos: ehReal ? origem.passos : gerar(origem.semente),
    indice: 0,
    tocando: false,
    velocidade: 2,
    semente: ehReal ? 0 : origem.semente,
    ehReal,
    avancar: () => {
      const { indice, passos } = get()
      if (indice < passos.length - 1) set({ indice: indice + 1 })
      else set({ tocando: false })
    },
    voltar: () => {
      const { indice } = get()
      if (indice > 0) set({ indice: indice - 1 })
    },
    reiniciar: () => set({ indice: 0, tocando: false }),
    irParaFim: () => set({ indice: Math.max(0, get().passos.length - 1), tocando: false }),
    setIndice: (i) => set({ indice: Math.min(Math.max(0, Math.round(i)), Math.max(0, get().passos.length - 1)) }),
    setTocando: (b) => set({ tocando: b }),
    setVelocidade: (v) => set({ velocidade: Math.min(VELOCIDADE_MAX, Math.max(VELOCIDADE_MIN, v)) }),
    setSemente: (s) => {
      if (get().ehReal) return
      set({ semente: s, passos: gerar(s), indice: 0, tocando: false })
    },
    novaSemente: () => get().setSemente(1 + Math.floor(Math.random() * 99_999)),
    carregar: (passos, tocar) => set({ passos, indice: 0, tocando: tocar && passos.length > 1 }),
  }))
}

export function selecionarAtual(s: SimulacaoState): Snapshot {
  return s.passos[s.indice]
}

export function selecionarUltimo(s: SimulacaoState): Snapshot {
  return s.passos[s.passos.length - 1]
}

export function selecionarNoFim(s: SimulacaoState): boolean {
  return s.indice === s.passos.length - 1
}

export function useSimulacao<T>(store: SimulacaoStore, seletor: (s: SimulacaoState) => T): T {
  return useStore(store, seletor)
}

/** Enquanto `tocando`, avança um passo a cada 1/velocidade segundos (como o `.task(id:)` da ExecucaoView). */
export function useTocar(store: SimulacaoStore): void {
  const tocando = useStore(store, (s) => s.tocando)
  const velocidade = useStore(store, (s) => s.velocidade)
  useEffect(() => {
    if (!tocando) return
    const id = setInterval(() => store.getState().avancar(), 1000 / velocidade)
    return () => clearInterval(id)
  }, [store, tocando, velocidade])
}
