import { Icon } from '@/shared/ui/Icon'
import { COR_ESTADO, ESTADOS_FILOSOFO, ROTULO_ESTADO } from './cores'
import s from './problemas.module.css'

export function LegendaFilosofos({ garcom }: { garcom: number | null }) {
  return (
    <div className={s.legenda}>
      {ESTADOS_FILOSOFO.map((e) => (
        <span key={e} className={s.legendaItem}>
          <span className={s.legendaPonto} style={{ background: COR_ESTADO[e] }} />
          {ROTULO_ESTADO[e]}
        </span>
      ))}
      <span className={s.legendaItem}><span className={s.legendaTraco} />espera</span>
      {garcom !== null && (
        <span className={s.legendaItem} style={{ fontWeight: 700, color: 'var(--destaque)' }}>
          <Icon name="person.badge.key" size={12} />Vagas do garçom: {garcom}
        </span>
      )}
    </div>
  )
}
