import { useState } from 'react'
import { COMO_FUNCIONA, oQueObservar, PROBLEMAS, RESULTADO_ESPERADO, VERSOES, type VersaoId } from '@/modules/engine'
import { GroupBox } from '@/shared/ui/GroupBox'
import { Icon } from '@/shared/ui/Icon'
import { ChevronRight } from 'lucide-react'
import s from './telas.module.css'

const CHAVE = 'explicacaoAberta'

function Secao({ titulo, icone, itens }: { titulo: string; icone: string; itens: string[] }) {
  return (
    <div className={s.secaoExplicacao}>
      <span className={`${s.secaoExplicacaoTitulo} rotulo`}><Icon name={icone} size={13} />{titulo}</span>
      {itens.map((item) => (
        <div key={item} className={s.item}><span className="secundario">•</span><span>{item}</span></div>
      ))}
    </div>
  )
}

export function ExplicacaoCard({ versao }: { versao: VersaoId }) {
  const [aberta, setAberta] = useState(() => localStorage.getItem(CHAVE) !== 'false')
  const info = VERSOES[versao]
  const alternar = () => {
    localStorage.setItem(CHAVE, String(!aberta))
    setAberta(!aberta)
  }
  return (
    <GroupBox>
      <button type="button" className={s.explicacaoCab} onClick={alternar} aria-expanded={aberta}>
        <ChevronRight size={14} className={`${s.chevron} ${aberta ? s.chevronAberto : ''}`} />
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 'var(--t-callout)' }}>
          <span className="secundario">{PROBLEMAS[info.problema].descricao}</span>
          <strong>{info.resumo}</strong>
        </span>
      </button>
      {aberta && (
        <div className={s.explicacaoCorpo}>
          <Secao titulo="Como funciona" icone="gearshape.2" itens={COMO_FUNCIONA[versao]} />
          <div className={s.secaoExplicacao}>
            <span className={`${s.secaoExplicacaoTitulo} rotulo`} style={{ color: info.ehProblema ? 'var(--laranja)' : 'var(--verde)' }}>
              <Icon name={info.ehProblema ? 'exclamationmark.triangle' : 'checkmark.seal'} size={13} />
              O que deve acontecer
            </span>
            <span>{RESULTADO_ESPERADO[versao]}</span>
          </div>
          <Secao titulo="O que observar na tela" icone="eye" itens={oQueObservar(versao)} />
        </div>
      )}
    </GroupBox>
  )
}
