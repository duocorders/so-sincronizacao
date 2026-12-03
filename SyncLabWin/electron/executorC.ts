import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { DivisorLinhas } from './linhas'

export interface ProcessoC {
  pid: number | undefined
  parar(): void
}

/**
 * Roda um binário C sem shell (caminho com espaços/acentos funciona) e entrega a saída
 * de stdout e stderr linha a linha. `aoFim` recebe o código de saída (null se foi morto).
 */
export function rodarBinario(
  caminho: string,
  env: NodeJS.ProcessEnv,
  aoLinha: (linha: string) => void,
  aoFim: (codigo: number | null) => void,
  aoErro: (msg: string) => void = () => {},
): ProcessoC {
  const falhou = (e: unknown) => {
    aoErro(`Falha ao executar: ${e instanceof Error ? e.message : String(e)}`)
    aoFim(-1)
  }

  let filho: ChildProcessWithoutNullStreams
  try {
    filho = spawn(caminho, [], { shell: false, windowsHide: true, env, stdio: ['pipe', 'pipe', 'pipe'] })
  } catch (e) {
    // Alguns erros (ex.: .exe bloqueado pelo antivírus) são lançados na hora, sem evento 'error'.
    // Avisa depois de retornar, quando quem chamou já guardou o processo.
    setImmediate(() => falhou(e))
    return { pid: undefined, parar: () => {} }
  }
  const saida = new DivisorLinhas()
  const erro = new DivisorLinhas()
  let terminou = false

  filho.stdout.on('data', (c: Buffer) => saida.push(c).forEach(aoLinha))
  filho.stderr.on('data', (c: Buffer) => erro.push(c).forEach(aoLinha))
  filho.on('error', (e) => {
    if (terminou) return
    terminou = true
    falhou(e)
  })
  filho.on('close', (codigo) => {
    if (terminou) return
    terminou = true
    saida.flush().forEach(aoLinha)
    erro.flush().forEach(aoLinha)
    aoFim(codigo)
  })

  return {
    pid: filho.pid,
    parar: () => {
      if (!terminou) filho.kill()
    },
  }
}
