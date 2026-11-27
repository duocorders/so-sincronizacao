import { useEffect } from 'react'
import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Snapshot, VersaoId } from '@/modules/engine'

// Equivalente à classe `Reproducao` de Model.swift: cada passo é um evento que o programa C
// real emitiu. Os controles só navegam por esses eventos: nada é inventado ou simulado.

export interface ReproducaoState {
  versao: VersaoId
  passos: Snapshot[]
  indice: number
  tocando: boolean
  velocidade: number
  avancar(): void
  voltar(): void
  reiniciar(): void
  irParaFim(): void
  setIndice(i: number): void
  setTocando(b: boolean): void
  setVelocidade(v: number): void
  carregar(passos: Snapshot[], tocar: boolean): void
}

export type ReproducaoStore = StoreApi<ReproducaoState>

export const VELOCIDADE_MIN = 0.5
export const VELOCIDADE_MAX = 8

export function createReproducaoStore(versao: VersaoId, passos: Snapshot[]): ReproducaoStore {
  return createStore<ReproducaoState>((set, get) => ({
    versao,
    passos,
    indice: 0,
    tocando: false,
    velocidade: 2,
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
    carregar: (passos, tocar) => set({ passos, indice: 0, tocando: tocar && passos.length > 1 }),
  }))
}

export function selecionarAtual(s: ReproducaoState): Snapshot {
  return s.passos[s.indice]
}

/** Enquanto `tocando`, avança um evento a cada 1/velocidade segundos (como o `.task(id:)` da ExecucaoView). */
export function useTocar(store: ReproducaoStore): void {
  const tocando = useStore(store, (s) => s.tocando)
  const velocidade = useStore(store, (s) => s.velocidade)
  useEffect(() => {
    if (!tocando) return
    const id = setInterval(() => store.getState().avancar(), 1000 / velocidade)
    return () => clearInterval(id)
  }, [store, tocando, velocidade])
}
