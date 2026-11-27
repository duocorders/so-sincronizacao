import { VERSOES } from '@/modules/engine'
import type { SimulacaoStore } from '@/modules/simulacao/store'
import { Icon } from '@/shared/ui/Icon'
import { corCss, textoBanner } from './faixa'
import { useSim } from './useSim'
import s from './telas.module.css'

export function Banner({ sim }: { sim: SimulacaoStore }) {
  const v = useSim(sim)
  const faixa = textoBanner(v.atual, VERSOES[v.versao].problema)
  if (!faixa) return null
  return (
    <div className={s.banner} style={{ background: corCss(faixa.cor) }} role="status">
      <Icon name={faixa.icone} size={16} />
      {faixa.texto}
    </div>
  )
}
