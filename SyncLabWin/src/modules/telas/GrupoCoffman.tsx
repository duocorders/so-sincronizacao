import { isDeadlock, VERSOES } from '@/modules/engine'
import type { SimulacaoStore } from '@/modules/simulacao/store'
import { GroupBox } from '@/shared/ui/GroupBox'
import { Icon } from '@/shared/ui/Icon'
import { useSim } from './useSim'
import s from './telas.module.css'

const CONDICOES = ['Exclusão mútua', 'Posse e espera', 'Não preempção', 'Espera circular']

export function GrupoCoffman({ sim }: { sim: SimulacaoStore }) {
  const v = useSim(sim)
  const deadlock = isDeadlock(v.atual)
  return (
    <GroupBox title="Condições de Coffman">
      <div className={s.coffman}>
        {CONDICOES.map((nome, i) => {
          const quebrada = VERSOES[v.versao].coffmanQuebrada === i
          const ativa = !quebrada && (i < 3 || deadlock)
          const cor = quebrada ? 'var(--verde)' : ativa ? 'var(--vermelho)' : 'var(--texto-2)'
          return (
            <div key={nome} style={{ display: 'contents' }}>
              <span style={{ color: cor, display: 'inline-flex' }}>
                <Icon name={quebrada ? 'xmark.circle.fill' : ativa ? 'checkmark.circle.fill' : 'circle'} size={15} />
              </span>
              <span className={quebrada ? s.riscado : ''}>{nome}</span>
              <span className={s.quebradaNota}>{quebrada ? 'quebrada pela solução' : ''}</span>
            </div>
          )
        })}
      </div>
    </GroupBox>
  )
}
