import { getVar, type World } from '@/modules/engine'
import type { ReproducaoStore } from '@/modules/reproducao/store'
import { Icon } from '@/shared/ui/Icon'
import { useRep } from '../useRep'
import { AtorAgora } from './AtorAgora'
import { FaixaPapel } from './FaixaPapel'
import s from './problemas.module.css'

function Metrica({ nome, valor, destaque = false }: { nome: string; valor: number; destaque?: boolean }) {
  return (
    <div>
      <div className={s.metricaNome}>{nome}</div>
      <div className={s.metricaValor} style={{ color: destaque ? 'var(--vermelho)' : undefined }}>{valor}</div>
    </div>
  )
}

function filaCV(nome: string, fila: number[], w: World): string {
  return `${nome}: ` + (fila.length === 0 ? 'ninguém' : fila.map((i) => w.threads[i].nome).join(', '))
}

export function BufferView({ rep }: { rep: ReproducaoStore }) {
  const v = useRep(rep)
  const w = v.atual.world
  const buf = w.arrays['buffer'] ?? []
  const val = (k: string) => getVar(w, k)
  const ocupados = buf.filter((x) => x !== 0).length

  return (
    <div className={s.coluna}>
      <AtorAgora rep={rep} />
      <FaixaPapel titulo="Produtores" icone="arrow.down.circle.fill" cor="var(--cor-produtor)" papel="produtor" rep={rep} />
      <div className={s.buffer}>
        {buf.map((x, i) => (
          <div key={i} className={s.slot}>
            <span className={s.ponteiro} style={{ color: 'var(--azul)' }}>{val('in') === i ? 'in ↓' : ' '}</span>
            <div className={s.slotCaixa} style={{ background: x === 0 ? 'color-mix(in srgb, var(--texto-2) 10%, transparent)' : 'color-mix(in srgb, var(--verde) 35%, transparent)' }}>
              {x === 0 ? '—' : x}
            </div>
            <span className={s.slotIndice}>[{i}]</span>
            <span className={s.ponteiro} style={{ color: 'var(--roxo)' }}>{val('out') === i ? 'out ↑' : ' '}</span>
          </div>
        ))}
      </div>
      <FaixaPapel titulo="Consumidores" icone="arrow.up.circle.fill" cor="var(--cor-consumidor)" papel="consumidor" rep={rep} />

      {val('count') < 0 && (
        <div className={s.alerta}>
          <Icon name="exclamationmark.octagon.fill" size={15} />
          count = {val('count')} é impossível: o consumidor retirou de um buffer que a variável diz estar vazio. É a race condition aparecendo.
        </div>
      )}
      <div className={s.metricas}>
        <Metrica nome="count" valor={val('count')} destaque={val('count') !== ocupados || val('count') < 0} />
        <Metrica nome="posições ocupadas" valor={ocupados} />
        <Metrica nome="produzidos" valor={val('produzidos')} />
        <Metrica nome="consumidos" valor={val('consumidos')} />
        {v.versao === 'pcQuebrada' && (
          <>
            <Metrica nome="atualizações perdidas" valor={val('perdidas')} destaque={val('perdidas') > 0} />
            <Metrica nome="esperado no total" valor={val('esperado')} />
          </>
        )}
      </div>

      {v.versao === 'pcCorrigida' && (
        <div className={s.linhaInfo}>
          <span className="rotulo"><Icon name="moon.zzz" />{filaCV('not_full', w.cvFilas[0] ?? [], w)}</span>
          <span className="rotulo"><Icon name="moon.zzz" />{filaCV('not_empty', w.cvFilas[1] ?? [], w)}</span>
          <span className="rotulo">
            <Icon name={w.semDono[0] === null ? 'lock.open' : 'lock.fill'} />
            {w.semDono[0] !== null && w.semDono[0] !== undefined ? `mutex com ${w.threads[w.semDono[0]].nome}` : 'mutex livre'}
          </span>
        </div>
      )}
    </div>
  )
}
