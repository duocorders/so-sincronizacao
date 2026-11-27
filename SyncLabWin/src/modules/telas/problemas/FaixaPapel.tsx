import type { ReproducaoStore } from '@/modules/reproducao/store'
import { Icon } from '@/shared/ui/Icon'
import { useRep } from '../useRep'
import { suave } from './cores'
import s from './problemas.module.css'

interface Props {
  titulo: string
  icone: string
  cor: string
  papel: string
  rep: ReproducaoStore
}

/** Uma linha com todas as threads de um papel e o estado de cada uma. */
export function FaixaPapel({ titulo, icone, cor, papel, rep }: Props) {
  const v = useRep(rep)
  return (
    <div className={s.faixa}>
      <span className={`${s.faixaTitulo} rotulo`} style={{ color: cor }}><Icon name={icone} size={13} />{titulo}</span>
      {v.atual.world.threads.filter((th) => th.papel === papel).map((th) => {
        const comando = v.atual.ator === th.id
        const bloq = v.bloqueada(th.id)
        return (
          <div key={th.id} className={s.faixaThread} style={{
            background: suave(cor, comando ? 35 : 10),
            borderColor: comando ? cor : bloq ? 'var(--vermelho)' : 'transparent',
            color: bloq ? 'var(--vermelho)' : undefined,
          }}>
            <span className={s.faixaNome}>{th.nome}</span>
            <span className={s.faixaEstado}>{comando ? 'executando' : th.terminou ? 'terminou' : bloq ? 'bloqueado' : 'pronto'}</span>
          </div>
        )
      })}
    </div>
  )
}
