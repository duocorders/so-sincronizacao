import type { ThreadState } from '@/modules/engine'
import type { ReproducaoStore } from '@/modules/reproducao/store'
import { Icon } from '@/shared/ui/Icon'
import { useRep, type RepView } from './useRep'
import s from './telas.module.css'

function cor(v: RepView, th: ThreadState): string {
  if (th.terminou) return 'var(--cinza)'
  if (v.bloqueada(th.id)) return 'var(--vermelho)'
  return v.atual.ator === th.id ? 'var(--destaque)' : 'var(--verde)'
}

export function ThreadsList({ rep }: { rep: ReproducaoStore }) {
  const v = useRep(rep)
  return (
    <div className={s.threads}>
      {v.atual.world.threads.map((th) => (
        <div key={th.id} className={`${s.thread} ${v.atual.ator === th.id ? s.threadAtiva : ''}`}>
          <span className={s.bolinha} style={{ background: cor(v, th) }} />
          <span className={s.threadNome}>{th.nome}</span>
          <span style={{ color: v.bloqueada(th.id) ? 'var(--vermelho)' : 'var(--texto-2)' }}>{v.status(th.id)}</span>
          <span className={s.espaco} />
          {th.passosBloqueado > 0 && (
            <span className={s.ampulheta} title="Eventos que se passaram enquanto esta thread estava bloqueada">
              <Icon name="hourglass" size={11} />
              {th.passosBloqueado}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
