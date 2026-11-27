import { useStore } from 'zustand'
import type { ExecutorStore } from '@/modules/execucao-real/store'
import { Button } from '@/shared/ui/Button'

export function BotaoRodarC({ exec, grande }: { exec: ExecutorStore; grande?: boolean }) {
  const { rodando, execucoes, comando, rodar, parar } = useStore(exec)
  if (rodando) {
    return <Button icone="stop.fill" variante="destrutivo" grande={grande} onClick={parar}>Parar</Button>
  }
  return (
    <Button icone="terminal.fill" variante="verde" grande={grande} onClick={rodar}
      title={`Executa ${comando} com threads reais e anima o que aconteceu (Ctrl+Enter)`}>
      {execucoes === 0 ? 'Rodar programa C' : 'Rodar de novo'}
    </Button>
  )
}
