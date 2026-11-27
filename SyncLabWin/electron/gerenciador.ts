import { rodarBinario, type ProcessoC } from './executorC'

export type Enviar = (canal: string, dado: unknown) => void
type Rodar = typeof rodarBinario

/** Um programa C por vez. Eventos de um processo já substituído ou descartado são ignorados. */
export class GerenciadorC {
  private atual: ProcessoC | null = null

  constructor(private readonly rodarFn: Rodar = rodarBinario) {}

  rodar(caminho: string, env: NodeJS.ProcessEnv, enviar: Enviar): void {
    this.descartar()
    const proc: ProcessoC = this.rodarFn(
      caminho,
      env,
      (linha) => { if (this.atual === proc) enviar('synclab:linha', linha) },
      (codigo) => {
        if (this.atual !== proc) return
        this.atual = null
        enviar('synclab:fim', codigo)
      },
      (msg) => { if (this.atual === proc) enviar('synclab:erro', msg) },
    )
    this.atual = proc
  }

  /** Botão "Parar": mata o processo; o fim chega normalmente ao renderer. */
  parar(): void {
    this.atual?.parar()
  }

  /** Troca de processo, janela fechada ou recarregada: mata e ignora o que vier depois. */
  descartar(): void {
    this.atual?.parar()
    this.atual = null
  }
}
