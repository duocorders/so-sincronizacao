import { create } from 'zustand'
import type { VersaoId } from '@/modules/engine'

interface AppState {
  versao: VersaoId
  setVersao: (v: VersaoId) => void
}

export const useAppStore = create<AppState>((set) => ({
  versao: 'jfDeadlock',
  setVersao: (versao) => set({ versao }),
}))
