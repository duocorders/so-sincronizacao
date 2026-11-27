import type { SynclabApi } from '@/modules/execucao-real/store'

declare global {
  interface Window {
    /** API do preload (electron/preload.ts). Ausente fora do Electron. */
    synclab?: SynclabApi
  }
}

export {}
