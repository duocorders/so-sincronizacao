import { isDeadlock } from '@/modules/engine'
import type { SimulacaoStore } from '@/modules/simulacao/store'
import { Icon } from '@/shared/ui/Icon'
import { corCss, type CorSistema } from './faixa'
import { useSim } from './useSim'
import s from './telas.module.css'

export function StatusChip({ sim, rodandoC = false }: { sim: SimulacaoStore; rodandoC?: boolean }) {
  const v = useSim(sim)
  const [texto, icone, cor]: [string, string, CorSistema] = rodandoC
    ? ['Rodando programa C', 'terminal', 'azul']
    : isDeadlock(v.atual) ? ['Deadlock', 'exclamationmark.octagon.fill', 'vermelho']
    : v.atual.travado ? ['Travado', 'hourglass', 'laranja']
    : v.atual.concluido ? ['Concluído', 'checkmark.seal.fill', 'verde']
    : v.tocando ? ['Executando', 'play.circle.fill', 'azul']
    : [`Passo ${v.indice}/${v.passos.length - 1}`, 'circle.dotted', 'secundario']
  const c = corCss(cor)
  return (
    <span className={s.chip} style={{ color: c, background: `color-mix(in srgb, ${c} 15%, transparent)` }}>
      <Icon name={icone} size={13} />
      {texto}
    </span>
  )
}
