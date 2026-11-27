import type { SynclabApi } from './store'

/** API do preload; fora do Electron devolve uma que só avisa que o modo real precisa do app desktop. */
export function obterApi(): SynclabApi {
  if (window.synclab) return window.synclab
  let erro: ((m: string) => void) | null = null
  let fim: ((c: number | null) => void) | null = null
  return {
    rodarC: () => {
      erro?.('A execução real só funciona no app desktop (Electron).')
      fim?.(-1)
    },
    pararC: () => {},
    onLinha: () => () => {},
    onFim: (cb) => { fim = cb; return () => { fim = null } },
    onErro: (cb) => { erro = cb; return () => { erro = null } },
  }
}
