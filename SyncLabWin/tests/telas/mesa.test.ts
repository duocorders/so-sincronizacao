import { describe, expect, test } from 'vitest'
import { fracaoGarfo, posicaoNaMesa } from '@/modules/telas/problemas/geometria'

describe('geometria da mesa', () => {
  test('garfo livre fica entre os dois pratos', () => {
    expect(fracaoGarfo(2, null)).toBe(2.5)
  })
  test('garfo com o filósofo da esquerda (mesmo número) encosta nele; com o da direita, no outro', () => {
    expect(fracaoGarfo(2, 2)).toBeCloseTo(2.2)
    expect(fracaoGarfo(2, 3)).toBeCloseTo(2.8)
  })
  test('posição segue a fórmula de MesaView: ângulo f/n·2π − π/2 a partir do centro', () => {
    const c = { x: 200, y: 100 }
    const p0 = posicaoNaMesa(0, 50, c, 5)
    expect(p0.x).toBeCloseTo(200)
    expect(p0.y).toBeCloseTo(50)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 2 * Math.PI - Math.PI / 2
      const p = posicaoNaMesa(i, 50, c, 5)
      expect(p.x).toBeCloseTo(200 + 50 * Math.cos(a))
      expect(p.y).toBeCloseTo(100 + 50 * Math.sin(a))
    }
  })
})
