import type { Ponto } from './geometria'
import s from './problemas.module.css'

interface Props {
  de: Ponto
  para: Ponto
  centro: Ponto
  noCiclo: boolean
}

/** Curva puxada para fora da mesa, com ponta de seta (A espera um garfo que está com B). */
export function SetaEspera({ de, para, centro, noCiclo }: Props) {
  const meio = { x: (de.x + para.x) / 2, y: (de.y + para.y) / 2 }
  const ctrl = { x: meio.x + (meio.x - centro.x) * 0.5, y: meio.y + (meio.y - centro.y) * 0.5 }
  const cor = noCiclo ? 'var(--vermelho)' : 'var(--laranja)'
  const angulo = (Math.atan2(para.y - ctrl.y, para.x - ctrl.x) * 180) / Math.PI
  const ponta = { x: para.x - (para.x - ctrl.x) * 0.28, y: para.y - (para.y - ctrl.y) * 0.28 }
  return (
    <g>
      <path
        className={s.seta}
        d={`M ${de.x} ${de.y} Q ${ctrl.x} ${ctrl.y} ${para.x} ${para.y}`}
        stroke={cor}
        strokeWidth={noCiclo ? 3 : 2}
      />
      <polygon points="-6,-5 6,0 -6,5" fill={cor} transform={`translate(${ponta.x} ${ponta.y}) rotate(${angulo})`} />
    </g>
  )
}
