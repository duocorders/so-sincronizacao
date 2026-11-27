import { ORDEM_PROBLEMAS, PROBLEMAS, VERSOES, type VersaoId } from '@/modules/engine'
import { Icon } from '@/shared/ui/Icon'
import s from './telas.module.css'

interface Props {
  selecao: VersaoId
  onSelecionar: (v: VersaoId) => void
}

export function BarraLateral({ selecao, onSelecionar }: Props) {
  return (
    <nav className={s.lateral} aria-label="Problemas e versões">
      {ORDEM_PROBLEMAS.map((p) => (
        <div key={p}>
          <div className={s.secaoTitulo} title={PROBLEMAS[p].descricao}>{PROBLEMAS[p].titulo}</div>
          {PROBLEMAS[p].versoes.map((id) => {
            const v = VERSOES[id]
            return (
              <button
                key={id}
                type="button"
                className={`${s.linha} ${id === selecao ? s.linhaAtiva : ''}`}
                onClick={() => onSelecionar(id)}
                title={v.resumo}
                aria-current={id === selecao}
              >
                <span className={s.linhaIcone} style={{ color: v.ehProblema ? 'var(--vermelho)' : 'var(--verde)', display: 'inline-flex' }}>
                  <Icon name={v.icone} size={16} />
                </span>
                <span>
                  <div className={s.linhaTitulo}>{v.titulo}</div>
                  <div className={s.linhaSub}>{v.subtitulo}</div>
                </span>
              </button>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
