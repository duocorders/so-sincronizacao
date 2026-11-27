import { VELOCIDADE_MAX, VELOCIDADE_MIN, type ReproducaoStore } from '@/modules/reproducao/store'
import type { ExecutorStore } from '@/modules/execucao-real/store'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'
import { Slider } from '@/shared/ui/Slider'
import { BotaoRodarC } from './BotaoRodarC'
import { useRep } from './useRep'
import s from './telas.module.css'

interface Props {
  rep: ReproducaoStore
  exec: ExecutorStore
  /** Falso enquanto o programa roda ou antes da primeira execução. */
  navegavel: boolean
}

export function alternarTocar(rep: ReproducaoStore): void {
  const st = rep.getState()
  if (!st.tocando && st.indice === st.passos.length - 1) st.reiniciar()
  st.setTocando(!st.tocando)
}

export function ControlesView({ rep, exec, navegavel }: Props) {
  const v = useRep(rep)
  const desligado = !navegavel

  return (
    <div className={s.controles}>
      <BotaoRodarC exec={exec} />

      <span className={s.divisor} />

      {/* Depois que o programa C termina, estes botões só navegam pelos eventos que ele gravou. */}
      <div className={s.grupoBotoes}>
        <Button rotuloEmbaixo variante="plano" icone="backward.end.fill" onClick={v.reiniciar} disabled={desligado}
          title="Volta ao primeiro evento: o programa acabou de começar">Início</Button>
        <Button rotuloEmbaixo variante="plano" icone="backward.frame.fill" onClick={v.voltar} disabled={desligado}
          title="Volta um evento (←)">Voltar</Button>
        <Button rotuloEmbaixo variante="proeminente" icone={v.tocando ? 'pause.fill' : 'play.fill'} onClick={() => alternarTocar(rep)} disabled={desligado}
          title={v.tocando ? 'Pausa a reprodução (espaço)' : 'Reproduz sozinho os eventos gravados, na velocidade escolhida (espaço)'}>
          {v.tocando ? 'Pausar' : 'Reproduzir'}
        </Button>
        <Button rotuloEmbaixo variante="plano" icone="forward.frame.fill" onClick={v.avancar} disabled={desligado}
          title="Mostra o próximo evento que uma thread real emitiu (→)">Avançar</Button>
        <Button rotuloEmbaixo variante="plano" icone="forward.end.fill" onClick={v.irParaFim} disabled={desligado}
          title="Pula para o final da execução">Fim</Button>
      </div>

      <span className={s.contador}>{v.indice}/{v.passos.length - 1}</span>

      <span className={s.legendinha}>Evento</span>
      <Slider min={0} max={Math.max(v.passos.length - 1, 1)} value={v.indice} onChange={v.setIndice}
        title="Arraste para ir a qualquer evento da execução" ariaLabel="Evento" disabled={desligado} />

      <span className={s.legendinha}>Velocidade</span>
      <Icon name="tortoise" size={15} />
      <Slider min={VELOCIDADE_MIN} max={VELOCIDADE_MAX} step={0.5} value={v.velocidade} onChange={v.setVelocidade}
        width={100} title="Velocidade da reprodução" ariaLabel="Velocidade" />
      <Icon name="hare" size={15} />
    </div>
  )
}
