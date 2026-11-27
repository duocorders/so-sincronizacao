import { useState } from 'react'
import { AJUDA_CONTROLES } from '@/modules/engine'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'
import { Popover } from '@/shared/ui/Popover'
import s from './telas.module.css'

const PASSOS = `1. Escolha um problema e uma versão na barra lateral.
   Ícone vermelho = versão que mostra o problema; verde = solução.
2. Leia o card "Como funciona" e o que deve acontecer.
3. Clique em "Rodar programa C" (Ctrl+Enter): o binário roda com threads reais.
4. Quando ele terminar, a tela reproduz o que cada thread fez.
   Use os botões para pausar, voltar ou avançar evento por evento.`

export function BotaoComoUsar() {
  const [aberto, setAberto] = useState(false)
  return (
    <Popover
      open={aberto}
      onClose={() => setAberto(false)}
      anchor={<Button icone="questionmark.circle" variante="plano" onClick={() => setAberto((a) => !a)}>Como usar</Button>}
    >
      <div className={s.ajuda}>
        <div className={s.ajudaTitulo}>Como usar o SyncLab</div>
        <div className={s.ajudaPassos}>{PASSOS}</div>
        <div className={s.ajudaSep} />
        {AJUDA_CONTROLES.map((c) => (
          <span key={c.texto} className="rotulo" style={{ gap: 8 }}><Icon name={c.icone} size={14} />{c.texto}</span>
        ))}
        <div className={s.ajudaSep} />
        <div className={s.ajudaRodape}>
          Cada evento foi impresso por uma thread real do programa C (linhas "@@ ..." do trace). A ordem é a que o sistema operacional escolheu: rodando de novo, a ordem pode mudar.
        </div>
      </div>
    </Popover>
  )
}
