import { useStore } from 'zustand'
import { isDeadlock } from '@/modules/engine'
import type { ExecutorStore } from '@/modules/execucao-real/store'
import { Icon } from '@/shared/ui/Icon'
import { corCss, type CorSistema } from './faixa'
import { useRep } from './useRep'
import s from './telas.module.css'

export function StatusChip({ exec }: { exec: ExecutorStore }) {
  const v = useRep(exec.getState().rep)
  const rodando = useStore(exec, (st) => st.rodando)
  const execucoes = useStore(exec, (st) => st.execucoes)
  const [texto, icone, cor]: [string, string, CorSistema] = rodando
    ? ['Rodando programa C', 'terminal', 'azul']
    : execucoes === 0 ? ['Pronto para rodar', 'terminal', 'secundario']
    : isDeadlock(v.atual) ? ['Deadlock', 'exclamationmark.octagon.fill', 'vermelho']
    : v.atual.travado ? ['Travado', 'hourglass', 'laranja']
    : v.atual.concluido ? ['Concluído', 'checkmark.seal.fill', 'verde']
    : v.tocando ? ['Reproduzindo', 'play.circle.fill', 'azul']
    : [`Evento ${v.indice}/${v.passos.length - 1}`, 'circle.dotted', 'secundario']
  const c = corCss(cor)
  return (
    <span className={s.chip} style={{ color: c, background: `color-mix(in srgb, ${c} 15%, transparent)` }}>
      <Icon name={icone} size={13} />
      {texto}
    </span>
  )
}
