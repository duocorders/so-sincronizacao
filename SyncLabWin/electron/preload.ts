import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'

function ouvir<T>(canal: string, cb: (dado: T) => void): () => void {
  const f = (_e: IpcRendererEvent, dado: T) => cb(dado)
  ipcRenderer.on(canal, f)
  return () => ipcRenderer.removeListener(canal, f)
}

contextBridge.exposeInMainWorld('synclab', {
  rodarC: (versao: string) => ipcRenderer.send('synclab:rodar', versao),
  pararC: () => ipcRenderer.send('synclab:parar'),
  onLinha: (cb: (linha: string) => void) => ouvir('synclab:linha', cb),
  onFim: (cb: (codigo: number | null) => void) => ouvir('synclab:fim', cb),
  onErro: (cb: (msg: string) => void) => ouvir('synclab:erro', cb),
})
