import { useEffect, useRef, type ReactNode } from 'react'
import { VERSOES } from '@/modules/engine'
import type { ReproducaoStore } from '@/modules/reproducao/store'
import { GroupBox } from '@/shared/ui/GroupBox'
import { GrupoCoffman } from './GrupoCoffman'
import { ThreadsList } from './ThreadsList'
import { useRep } from './useRep'
import s from './telas.module.css'

interface Props {
  rep: ReproducaoStore
  /** Console do programa C. */
  console: ReactNode
}

export function PainelLateral({ rep, console }: Props) {
  const v = useRep(rep)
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
        {VERSOES[v.versao].problema === 'filosofos' && <GrupoCoffman rep={rep} />}
        <GroupBox title={`Evento ${v.indice} de ${v.passos.length - 1}`}>
          <div className={s.textoPasso}>{v.atual.texto}</div>
          {v.atual.linhaC !== '' && <div className={`${s.codigo} selecionavel`}>{v.atual.linhaC}</div>}
          <div className={s.arquivo}>{VERSOES[v.versao].arquivoC}</div>
        </GroupBox>
        <GroupBox title="Threads">
          <ThreadsList rep={rep} />
        </GroupBox>
        <GroupBox title="Saída do programa C">{console}</GroupBox>
        <GroupBox title="Eventos (trace)">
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
