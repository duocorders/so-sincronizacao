import { createStore, type StoreApi } from 'zustand/vanilla'
import { classificar, TraceReal, VERSOES, type TipoLinha, type VersaoId } from '@/modules/engine'
import { createReproducaoStore, type ReproducaoStore } from '@/modules/reproducao/store'

// Equivalente à classe `ExecutorC` de ExecutorC.swift: roda o binário C (pelo processo main do
// Electron), mostra o printf no console e reproduz na tela os eventos do trace.

/** API exposta pelo preload (window.synclab). */
export interface SynclabApi {
  rodarC(versao: VersaoId): void
  pararC(): void
  onLinha(cb: (linha: string) => void): () => void
  onFim(cb: (codigo: number | null) => void): () => void
  onErro(cb: (msg: string) => void): () => void
}

export interface LinhaSaida {
  id: number
  texto: string
  tipo: TipoLinha
}

export interface ExecutorState {
  versao: VersaoId
  comando: string
  linhas: LinhaSaida[]
  rodando: boolean
  codigoSaida: number | null
  inicio: number | null
  fim: number | null
  execucoes: number
  eventos: number
  /** Eventos da execução real, reproduzidos na tela. */
  rep: ReproducaoStore
  rodar(): void
  parar(): void
  /** Solta as assinaturas e mata o processo (troca de versão/modo). */
  descartar(): void
}

export type ExecutorStore = StoreApi<ExecutorState>

export function createExecutorStore(versao: VersaoId, api: SynclabApi): ExecutorStore {
  const comando = `./bin/${VERSOES[versao].binario}`
  let trace = new TraceReal(versao)
  let cancelar: (() => void)[] = []
  let pendentes: LinhaSaida[] = []
  let agendado = false

  const soltar = () => {
    cancelar.forEach((f) => f())
    cancelar = []
  }

  return createStore<ExecutorState>((set, get) => {
    const sistema = (texto: string) =>
      set((s) => ({ linhas: [...s.linhas, { id: s.linhas.length, texto, tipo: 'sistema' }] }))

    // Agrupa as linhas do printf num frame para não renderizar a cada linha.
    const descarregar = () => {
      agendado = false
      if (pendentes.length === 0) return
      const novas = pendentes
      pendentes = []
      set((s) => ({ linhas: [...s.linhas, ...novas.map((l, i) => ({ ...l, id: s.linhas.length + i }))] }))
    }

    const aoLinha = (texto: string) => {
      if (texto.startsWith('@@ ')) {
        trace.processar(texto.slice(3))
        set((s) => ({ eventos: s.eventos + 1 }))
        return
      }
      pendentes.push({ id: 0, texto, tipo: classificar(texto) })
      if (!agendado) {
        agendado = true
        queueMicrotask(descarregar)
      }
    }

    const aoFim = (codigo: number | null) => {
      descarregar()
      soltar()
      const deadlock = get().linhas.some((l) => l.texto.includes('DEADLOCK DETECTADO'))
      trace.finalizar(deadlock, `código ${codigo ?? 'interrompido'}`)
      get().rep.getState().carregar([...trace.passos], true)
      set({ codigoSaida: codigo, fim: Date.now(), rodando: false })
    }

    return {
      versao,
      comando,
      linhas: [],
      rodando: false,
      codigoSaida: null,
      inicio: null,
      fim: null,
      execucoes: 0,
      eventos: 0,
      rep: createReproducaoStore(versao, [...trace.passos]),
      rodar: () => {
        if (get().rodando) return
        trace = new TraceReal(versao)
        pendentes = []
        get().rep.getState().carregar([...trace.passos], false)
        set((s) => ({ linhas: [], eventos: 0, codigoSaida: null, fim: null, execucoes: s.execucoes + 1, rodando: true, inicio: Date.now() }))
        sistema(`$ ${comando}`)
        cancelar = [api.onLinha(aoLinha), api.onFim(aoFim), api.onErro(sistema)]
        api.rodarC(versao)
      },
      parar: () => {
        if (!get().rodando) return
        api.pararC()
        sistema('Execução interrompida pelo usuário.')
      },
      descartar: () => {
        const rodando = get().rodando
        soltar()
        if (rodando) {
          api.pararC()
          set({ rodando: false })
        }
      },
    }
  })
}

export function duracao(s: Pick<ExecutorState, 'inicio' | 'fim'>): number | null {
  if (s.inicio === null) return null
  return ((s.fim ?? Date.now()) - s.inicio) / 1000
}
