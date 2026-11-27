import { existsSync } from 'node:fs'
import { app, ipcMain, type WebContents } from 'electron'
import { VERSOES, type VersaoId } from '../src/modules/engine/catalogo'
import { caminhoBinario } from './caminhos'
import { rodarBinario, type ProcessoC } from './executorC'

// Um programa C por vez. Eventos de um processo antigo (já substituído ou parado) são ignorados.
let atual: ProcessoC | null = null

export function pararAtual(): void {
  atual?.parar()
  atual = null
}

function ehVersao(v: unknown): v is VersaoId {
  return typeof v === 'string' && v in VERSOES
}

function rodar(destino: WebContents, versao: VersaoId): void {
  pararAtual()
  const info = VERSOES[versao]
  const caminho = caminhoBinario(info.binario, {
    empacotado: app.isPackaged,
    plataforma: process.platform,
    resourcesPath: process.resourcesPath,
    appPath: app.getAppPath(),
  })
  const enviar = (canal: string, dado: unknown) => {
    if (!destino.isDestroyed()) destino.send(canal, dado)
  }
  if (!existsSync(caminho)) {
    enviar('synclab:erro', `Binário não encontrado: ${caminho}`)
    enviar('synclab:fim', -1)
    return
  }
  const env = {
    ...process.env,
    SYNCLAB_TRACE: '1',
    // Produtor-consumidor gera centenas de milhares de eventos: anima só o começo.
    SYNCLAB_TRACE_MAX: info.problema === 'produtorConsumidor' ? '400' : '5000',
  }
  const proc: ProcessoC = rodarBinario(
    caminho,
    env,
    (linha) => { if (atual === proc) enviar('synclab:linha', linha) },
    (codigo) => {
      if (atual !== proc) return
      atual = null
      enviar('synclab:fim', codigo)
    },
    (msg) => { if (atual === proc) enviar('synclab:erro', msg) },
  )
  atual = proc
}

export function registrarIpc(): void {
  ipcMain.on('synclab:rodar', (e, versao: unknown) => {
    if (ehVersao(versao)) rodar(e.sender, versao)
  })
  ipcMain.on('synclab:parar', () => pararAtual())
}
