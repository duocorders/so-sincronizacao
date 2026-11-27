import type { ThreadState } from '@/modules/engine'
import type { SimulacaoStore } from '@/modules/simulacao/store'
import { Icon } from '@/shared/ui/Icon'
import { useSim, type SimView } from './useSim'
import s from './telas.module.css'

function cor(v: SimView, th: ThreadState): string {
  if (th.terminou) return 'var(--cinza)'
  if (v.bloqueada(th.id)) return 'var(--vermelho)'
  return v.atual.ator === th.id ? 'var(--destaque)' : 'var(--verde)'
}

export function ThreadsList({ sim }: { sim: SimulacaoStore }) {
  const v = useSim(sim)
  return (
    <div className={s.threads}>
      {v.atual.world.threads.map((th) => (
        <div key={th.id} className={`${s.thread} ${v.atual.ator === th.id ? s.threadAtiva : ''}`}>
          <span className={s.bolinha} style={{ background: cor(v, th) }} />
          <span className={s.threadNome}>{th.nome}</span>
          <span style={{ color: v.bloqueada(th.id) ? 'var(--vermelho)' : 'var(--texto-2)' }}>{v.status(th.id)}</span>
          {th.regs['reg'] !== undefined && <span className={s.reg}>reg={th.regs['reg']}</span>}
          <span className={s.espaco} />
          {th.passosBloqueado > 0 && (
            <span className={s.ampulheta} title="Passos que esta thread passou bloqueada">
              <Icon name="hourglass" size={11} />
              {th.passosBloqueado}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
