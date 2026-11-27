import { existsSync } from 'node:fs'
import { app, ipcMain, type WebContents } from 'electron'
import { VERSOES, type VersaoId } from '../src/modules/engine/catalogo'
import { caminhoBinario } from './caminhos'
import { GerenciadorC } from './gerenciador'

const gerenciador = new GerenciadorC()

/** Fechar/recarregar a janela ou sair do app: encerra o programa C sem avisar o renderer. */
export function pararAtual(): void {
  gerenciador.descartar()
}

function ehVersao(v: unknown): v is VersaoId {
  return typeof v === 'string' && v in VERSOES
}

function rodar(destino: WebContents, versao: VersaoId): void {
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
    gerenciador.descartar()
    enviar('synclab:erro', `Binário não encontrado: ${caminho}`)
    enviar('synclab:fim', -1)
    return
  }
  gerenciador.rodar(caminho, {
    ...process.env,
    SYNCLAB_TRACE: '1',
    // Produtor-consumidor gera centenas de milhares de eventos: anima só o começo.
    SYNCLAB_TRACE_MAX: info.problema === 'produtorConsumidor' ? '400' : '5000',
  }, enviar)
}

export function registrarIpc(): void {
  ipcMain.on('synclab:rodar', (e, versao: unknown) => {
    if (ehVersao(versao)) rodar(e.sender, versao)
  })
  ipcMain.on('synclab:parar', () => gerenciador.parar())
}
