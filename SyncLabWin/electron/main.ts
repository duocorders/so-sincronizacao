import { join } from 'node:path'
import { app, BrowserWindow, Menu } from 'electron'
import { pararAtual, registrarIpc } from './ipc'

const emDev = !app.isPackaged

function criarJanela(): void {
  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1000,
    minHeight: 640,
    title: 'SyncLab',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  janela.once('ready-to-show', () => janela.show())
  janela.on('page-title-updated', (e) => e.preventDefault())
  // Recarregar ou fechar a janela encerra qualquer programa C em execução.
  janela.webContents.on('did-start-navigation', (_e, _url, _inPlace, principal) => { if (principal) pararAtual() })
  janela.on('closed', pararAtual)

  if (emDev && process.env['ELECTRON_RENDERER_URL']) {
    void janela.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void janela.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  if (!emDev) Menu.setApplicationMenu(null)
  registrarIpc()
  criarJanela()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) criarJanela()
  })
})

app.on('before-quit', pararAtual)
app.on('window-all-closed', () => {
  pararAtual()
  app.quit()
})
