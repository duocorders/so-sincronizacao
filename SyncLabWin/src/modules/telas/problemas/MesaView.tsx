import { INDICE_GARCOM, getReg, NUM_FILOSOFOS } from '@/modules/engine'
import type { ReproducaoStore } from '@/modules/reproducao/store'
import { useRep } from '../useRep'
import { COR_ESTADO, estadoFilosofo, suave } from './cores'
import { FilosofoView } from './FilosofoView'
import { GarfoView } from './GarfoView'
import { fracaoGarfo, posicaoNaMesa } from './geometria'
import { LegendaFilosofos } from './LegendaFilosofos'
import { SetaEspera } from './SetaEspera'
import { useTamanho } from './useTamanho'
import s from './problemas.module.css'

const n = NUM_FILOSOFOS
const indices = Array.from({ length: n }, (_, i) => i)

export function MesaView({ rep }: { rep: ReproducaoStore }) {
  const v = useRep(rep)
  const st = v.atual
  const [ref, { largura, altura }] = useTamanho<HTMLDivElement>()
  const c = { x: largura / 2, y: altura / 2 }
  const r = Math.min(largura, altura) * 0.38
  const pos = (f: number, raio: number) => posicaoNaMesa(f, raio, c, n)
  const em = (p: { x: number; y: number }) => ({ left: p.x, top: p.y })

  return (
    <div className={s.preencher}>
      <div ref={ref} className={s.mesaArea}>
        {largura > 0 && (
          <>
            <div className={`${s.abs} ${s.mesa}`} style={{ ...em(c), width: r * 1.45, height: r * 1.45 }} />

            {indices.map((i) => {
              const comendo = estadoFilosofo(v, i) === 'comendo'
              return (
                <div key={`prato${i}`} className={`${s.abs} ${s.prato}`}
                  style={{ ...em(pos(i, r * 0.52)), transform: `translate(-50%, -50%) scale(${comendo ? 1.12 : 1})` }}>
                  {comendo ? '🍝' : ''}
                </div>
              )
            })}

            <svg className={s.camada}>
              {st.arestas.map((a) => (
                <SetaEspera key={`${a.de}-${a.para}`} de={pos(a.de, r)} para={pos(a.para, r)} centro={c} noCiclo={st.ciclo.includes(a.de)} />
              ))}
              {indices.map((g) => {
                const dono = st.world.semDono[g]
                if (dono === null) return null
                const de = pos(dono, r)
                const para = pos(fracaoGarfo(g, dono), r * 0.7)
                return (
                  <line key={`braco${g}`} x1={de.x} y1={de.y} x2={para.x} y2={para.y}
                    stroke={suave(COR_ESTADO[estadoFilosofo(v, dono)], 55)} strokeWidth={4} strokeLinecap="round" />
                )
              })}
            </svg>

            {indices.map((g) => {
              const dono = st.world.semDono[g]
              const f = fracaoGarfo(g, dono)
              return (
                <div key={`garfo${g}`} className={s.abs}
                  title={`Garfo ${g}` + (dono !== null ? ` — com F${dono}` : ' — livre')}
                  style={{ ...em(pos(f, dono === null ? r * 0.5 : r * 0.7)), transform: `translate(-50%, -50%) rotate(${(f / n) * 360}deg) scale(${dono === null ? 0.9 : 1.1})` }}>
                  <GarfoView numero={g} cor={dono !== null ? COR_ESTADO[estadoFilosofo(v, dono)] : null} />
                </div>
              )
            })}

            {indices.map((i) => (
              <div key={`f${i}`} className={s.abs} style={em(pos(i, r * 1.02))}>
                <FilosofoView nome={`F${i}`} estado={estadoFilosofo(v, i)} ativo={st.ator === i}
                  refeicoes={getReg(st.world, i, 'refeicoes')} />
              </div>
            ))}
          </>
        )}
      </div>
      <LegendaFilosofos garcom={v.versao === 'jfGarcom' ? st.world.sems[INDICE_GARCOM] : null} />
    </div>
  )
}
