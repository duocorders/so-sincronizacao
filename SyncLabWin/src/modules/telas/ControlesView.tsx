import { useState, type ReactNode } from 'react'
import { VELOCIDADE_MAX, VELOCIDADE_MIN, type SimulacaoStore } from '@/modules/simulacao/store'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'
import { Slider } from '@/shared/ui/Slider'
import { useSim } from './useSim'
import s from './telas.module.css'

interface Props {
  sim: SimulacaoStore
  /** No modo Execução real, o botão "Rodar programa C" ocupa o lugar da semente. */
  acaoReal?: ReactNode
}

export function alternarTocar(sim: SimulacaoStore): void {
  const st = sim.getState()
  if (!st.tocando && st.indice === st.passos.length - 1) st.reiniciar()
  st.setTocando(!st.tocando)
}

export function ControlesView({ sim, acaoReal }: Props) {
  const v = useSim(sim)
  // Texto em edição no campo Semente; null = mostra a semente atual.
  const [rascunho, setRascunho] = useState<string | null>(null)
  const textoSemente = rascunho ?? String(v.semente)

  const aplicarSemente = () => {
    if (rascunho === null) return
    const n = Number(rascunho)
    if (rascunho !== '' && Number.isInteger(n) && n !== v.semente) v.setSemente(n)
    setRascunho(null)
  }

  return (
    <div className={s.controles}>
      <div className={s.grupoBotoes}>
        <Button rotuloEmbaixo variante="plano" icone="backward.end.fill" onClick={v.reiniciar}
          title="Volta ao passo 0: estado inicial, nenhuma thread executou ainda">Reiniciar</Button>
        <Button rotuloEmbaixo variante="plano" icone="backward.frame.fill" onClick={v.voltar}
          title="Desfaz o último passo (←)">Voltar</Button>
        <Button rotuloEmbaixo variante="proeminente" icone={v.tocando ? 'pause.fill' : 'play.fill'} onClick={() => alternarTocar(sim)}
          title={v.tocando ? 'Pausa a execução automática (espaço)' : 'Avança os passos sozinho, na velocidade escolhida (espaço)'}>
          {v.tocando ? 'Pausar' : 'Executar'}
        </Button>
        <Button rotuloEmbaixo variante="plano" icone="forward.frame.fill" onClick={v.avancar}
          title="Executa UMA instrução atômica de UMA thread (→)">Avançar</Button>
        <Button rotuloEmbaixo variante="plano" icone="forward.end.fill" onClick={v.irParaFim}
          title="Pula direto para o resultado final da execução">Fim</Button>
      </div>

      <span className={s.contador}>{v.indice}/{v.passos.length - 1}</span>

      <span className={s.legendinha}>Passo</span>
      <Slider min={0} max={Math.max(v.passos.length - 1, 1)} value={v.indice} onChange={v.setIndice}
        title="Arraste para ir a qualquer passo da execução" ariaLabel="Passo" />

      <span className={s.legendinha}>Velocidade</span>
      <Icon name="tortoise" size={15} />
      <Slider min={VELOCIDADE_MIN} max={VELOCIDADE_MAX} step={0.5} value={v.velocidade} onChange={v.setVelocidade}
        width={100} title="Velocidade da execução automática" ariaLabel="Velocidade" />
      <Icon name="hare" size={15} />

      <span className={s.divisor} />

      {acaoReal ?? (
        <>
          <span title="Número que define a ordem em que as threads são escalonadas. A mesma semente sempre repete a mesma execução.">
            Semente
          </span>
          <input
            className={s.campoSemente}
            value={textoSemente}
            inputMode="numeric"
            aria-label="Semente"
            onChange={(e) => setRascunho(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => { if (e.key === 'Enter') aplicarSemente() }}
            onBlur={aplicarSemente}
          />
          <Button icone="shuffle" onClick={() => { setRascunho(null); v.novaSemente() }} title="Gera outra intercalação das threads">Nova execução</Button>
        </>
      )}
    </div>
  )
}
