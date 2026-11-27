import { Icon } from '@/shared/ui/Icon'
import { COR_ESTADO, gradiente, ICONE_ESTADO, ROTULO_ESTADO, suave, type EstadoFilosofo } from './cores'
import s from './problemas.module.css'

interface Props {
  nome: string
  estado: EstadoFilosofo
  ativo: boolean
  refeicoes: number
}

export function FilosofoView({ nome, estado, ativo, refeicoes }: Props) {
  const cor = COR_ESTADO[estado]
  return (
    <div className={s.filosofo}>
      <div
        className={`${s.filosofoCirculo} ${ativo ? s.filosofoAtivo : ''}`}
        style={{ background: gradiente(cor), boxShadow: `0 0 ${ativo ? 10 : 4}px ${suave(cor, 60)}` }}
      >
        <Icon name={ICONE_ESTADO[estado]} size={22} strokeWidth={2.5} />
      </div>
      <div className={s.filosofoNome}>
        {nome}
        {refeicoes > 0 && <span className={s.filosofoRefeicoes}>🍝{refeicoes}</span>}
      </div>
      <span className={s.estadoChip} style={{ background: suave(cor, 20), color: cor }}>{ROTULO_ESTADO[estado]}</span>
    </div>
  )
}
