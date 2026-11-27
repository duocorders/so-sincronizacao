import { useEffect, useRef, type ReactNode } from 'react'
import { VERSOES } from '@/modules/engine'
import type { SimulacaoStore } from '@/modules/simulacao/store'
import { GroupBox } from '@/shared/ui/GroupBox'
import { GrupoCoffman } from './GrupoCoffman'
import { ThreadsList } from './ThreadsList'
import { useSim } from './useSim'
import s from './telas.module.css'

interface Props {
  sim: SimulacaoStore
  /** Console do programa C (só no modo Execução real). */
  console?: ReactNode
}

export function PainelLateral({ sim, console }: Props) {
  const v = useSim(sim)
  const logRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Rola só a caixa do log (scrollIntoView rolaria o painel inteiro junto).
    const log = logRef.current
    const item = log?.querySelector<HTMLElement>('[data-atual="true"]')
    if (!log || !item) return
    const topo = item.offsetTop // .log é position: relative, então é o offsetParent
    if (topo < log.scrollTop) log.scrollTop = topo
    else if (topo + item.offsetHeight > log.scrollTop + log.clientHeight) log.scrollTop = topo + item.offsetHeight - log.clientHeight
  }, [v.indice, v.passos])

  return (
    <div className={s.rolagem}>
      <div className={s.painel}>
        {VERSOES[v.versao].problema === 'filosofos' && <GrupoCoffman sim={sim} />}
        <GroupBox title={`Passo ${v.indice} de ${v.passos.length - 1}`}>
          <div className={s.textoPasso}>{v.atual.texto}</div>
          {v.atual.linhaC !== '' && <div className={`${s.codigo} selecionavel`}>{v.atual.linhaC}</div>}
          <div className={s.arquivo}>{VERSOES[v.versao].arquivoC}</div>
        </GroupBox>
        <GroupBox title="Threads">
          <ThreadsList sim={sim} />
        </GroupBox>
        {console && <GroupBox title="Saída do programa C">{console}</GroupBox>}
        <GroupBox title={console ? 'Eventos (trace)' : 'Log'}>
          <div className={s.log} ref={logRef}>
            {v.passos.slice(0, v.indice + 1).map((p, i) => (
              <div key={i} data-atual={i === v.indice} className={`${s.logLinha} ${i === v.indice ? s.logAtual : ''}`}>
                #{i}  {p.texto}
              </div>
            ))}
          </div>
        </GroupBox>
      </div>
    </div>
  )
}
