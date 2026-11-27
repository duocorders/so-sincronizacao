import { getVar, type ThreadState, type World } from '@/modules/engine'
import type { ReproducaoStore } from '@/modules/reproducao/store'
import { GroupBox } from '@/shared/ui/GroupBox'
import { Icon } from '@/shared/ui/Icon'
import { useRep, type RepView } from '../useRep'
import { AtorAgora } from './AtorAgora'
import { gradiente, suave } from './cores'
import s from './problemas.module.css'

function corRecurso(w: World): string {
  return getVar(w, 'escrevendo') > 0 ? 'var(--roxo)' : getVar(w, 'lendo') > 0 ? 'var(--azul)' : 'var(--texto-2)'
}

function Ficha({ th, v }: { th: ThreadState; v: RepView }) {
  const leitor = th.papel === 'leitor'
  const ativo = v.atual.ator === th.id
  const cor = th.terminou ? 'var(--cinza)' : leitor ? 'var(--azul)' : 'var(--roxo)'
  return (
    <div className={s.ficha} style={{ background: ativo ? suave('var(--destaque)', 18) : undefined }}>
      <div className={s.fichaCirculo} style={{ background: gradiente(cor), boxShadow: ativo ? 'inset 0 0 0 3px var(--destaque)' : undefined }}>
        <Icon name={th.terminou ? 'checkmark' : leitor ? 'book.fill' : 'pencil'} size={17} strokeWidth={2.4} />
      </div>
      <span className={s.fichaNome}>{th.nome}</span>
      <span className={s.fichaPapel}>{leitor ? 'leitor' : 'escritor'}</span>
    </div>
  )
}

export function RecursoView({ rep }: { rep: ReproducaoStore }) {
  const v = useRep(rep)
  const w = v.atual.world
  const dentro = w.threads.filter((t) => t.fase === 'lendo' || t.fase === 'escrevendo')
  const esperando = w.threads.filter((t) => v.bloqueada(t.id))
  const ids = new Set([...dentro, ...esperando].map((t) => t.id))
  const fora = w.threads.filter((t) => !ids.has(t.id))
  const cor = corRecurso(w)

  return (
    <div className={s.coluna}>
      <AtorAgora rep={rep} />
      <div className={s.legendaPapeis}>
        <span className="rotulo" style={{ color: 'var(--azul)' }}><Icon name="book.fill" size={12} />Leitores (vários ao mesmo tempo)</span>
        <span className="rotulo" style={{ color: 'var(--roxo)' }}><Icon name="pencil" size={12} />Escritores (acesso exclusivo)</span>
      </div>
      <div className={s.recurso} style={{ background: suave(cor, 15), borderColor: cor }}>
        <span className={`${s.recursoTitulo} rotulo`}><Icon name="cylinder.split.1x2" size={15} />Dado compartilhado</span>
        <div className={s.fichas} style={{ minHeight: 64 }}>
          {dentro.map((th) => <Ficha key={th.id} th={th} v={v} />)}
        </div>
        {dentro.length === 0 && <span className="terciario">vazio</span>}
      </div>
      <div className={s.contadores}>
        <span className="rotulo"><Icon name="book" />read_count = {getVar(w, 'read_count')}</span>
        {v.versao === 'lePrioEscritor' && <span className="rotulo"><Icon name="pencil" />write_count = {getVar(w, 'write_count')}</span>}
        <span className="rotulo" style={{ color: getVar(w, 'violacoes') > 0 ? 'var(--vermelho)' : 'var(--texto-2)' }}>
          <Icon name="exclamationmark.shield" />violações = {getVar(w, 'violacoes')}
        </span>
      </div>
      <GroupBox title="Fila de espera (bloqueados)">
        <div className={s.fichas}>{esperando.map((th) => <Ficha key={th.id} th={th} v={v} />)}</div>
      </GroupBox>
      <GroupBox title="Fora">
        <div className={s.fichas}>{fora.map((th) => <Ficha key={th.id} th={th} v={v} />)}</div>
      </GroupBox>
    </div>
  )
}
