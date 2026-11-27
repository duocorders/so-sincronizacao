import type { ReproducaoStore } from '@/modules/reproducao/store'
import { Icon } from '@/shared/ui/Icon'
import { useRep } from '../useRep'
import { corPapel, iconePapel, suave } from './cores'
import s from './problemas.module.css'

/** Mostra qual thread executou o último passo, o papel dela e o que fez. */
export function AtorAgora({ rep }: { rep: ReproducaoStore }) {
  const v = useRep(rep)
  const th = v.atual.ator !== null ? v.atual.world.threads[v.atual.ator] : null
  const cor = th ? corPapel(th.papel) : 'var(--texto-2)'
  return (
    <div className={s.ator} style={{ background: suave(cor, 12) }}>
      <span style={{ color: cor, display: 'inline-flex' }}><Icon name={th ? iconePapel(th.papel) : 'play.circle'} size={22} /></span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span className={s.atorTitulo}>{th ? `${th.nome} (${th.papel}) está no comando` : 'Nenhuma thread executou ainda'}</span>
        <span className={s.atorTexto}>{v.atual.texto}</span>
      </div>
    </div>
  )
}
