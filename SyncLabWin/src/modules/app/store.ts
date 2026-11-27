import { create } from 'zustand'
import type { VersaoId } from '@/modules/engine'

export type ModoExecucao = 'real' | 'simulacao'

const CHAVE_MODO = 'modoExecucao'

function modoSalvo(): ModoExecucao {
  try {
    return globalThis.localStorage?.getItem(CHAVE_MODO) === 'simulacao' ? 'simulacao' : 'real'
  } catch {
    return 'real'
  }
}

interface AppState {
  versao: VersaoId
  modo: ModoExecucao
  setVersao: (v: VersaoId) => void
  setModo: (m: ModoExecucao) => void
}

export const useAppStore = create<AppState>((set) => ({
  versao: 'jfDeadlock',
  modo: modoSalvo(),
  setVersao: (versao) => set({ versao }),
  setModo: (modo) => {
    try {
      globalThis.localStorage?.setItem(CHAVE_MODO, modo)
    } catch {
      /* sem persistência */
    }
    set({ modo })
  },
}))
