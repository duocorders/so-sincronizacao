import { Icon } from '@/shared/ui/Icon'
import { gradiente } from './cores'
import s from './problemas.module.css'

/** Garfo: livre (material) ou com a cor de quem o segura. */
export function GarfoView({ numero, cor }: { numero: number; cor: string | null }) {
  const estilo = cor
    ? { background: gradiente(cor), border: '1.5px solid rgba(255,255,255,0.6)', color: '#fff', boxShadow: `0 0 8px color-mix(in srgb, ${cor} 50%, transparent)` }
    : undefined
  return (
    <div className={`${s.garfo} ${cor ? '' : s.garfoLivre}`} style={estilo}>
      <Icon name="fork.knife" size={15} strokeWidth={2.5} />
      <span className={s.garfoNumero}>{numero}</span>
    </div>
  )
}
