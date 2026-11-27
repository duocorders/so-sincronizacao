import { VERSOES } from '@/modules/engine'
import type { ReproducaoStore } from '@/modules/reproducao/store'
import { Icon } from '@/shared/ui/Icon'
import { corCss, textoBanner } from './faixa'
import { useRep } from './useRep'
import s from './telas.module.css'

export function Banner({ rep }: { rep: ReproducaoStore }) {
  const v = useRep(rep)
  const faixa = textoBanner(v.atual, VERSOES[v.versao].problema)
  if (!faixa) return null
  return (
    <div className={s.banner} style={{ background: corCss(faixa.cor) }} role="status">
      <Icon name={faixa.icone} size={16} />
      {faixa.texto}
    </div>
  )
}
