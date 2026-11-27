import { describe, expect, test } from 'vitest'
import { criarCenario, executar, setVar, type Snapshot } from '@/modules/engine'
import { textoBanner } from '@/modules/telas/faixa'

const ultimo = (v: Parameters<typeof criarCenario>[0], s = 1): Snapshot => {
  const p = executar(criarCenario(v), s)
  return p[p.length - 1]
}

describe('textoBanner', () => {
  test('deadlock mostra o ciclo fechado', () => {
    const b = textoBanner(ultimo('jfDeadlock'), 'filosofos')
    expect(b?.texto).toBe('DEADLOCK: espera circular F0 → F1 → F2 → F3 → F4 → F0')
    expect(b?.cor).toBe('vermelho')
  })

  test('produtor-consumidor com atualizações perdidas', () => {
    const s = ultimo('pcCorrigida')
    setVar(s.world, 'perdidas', 2)
    setVar(s.world, 'count', 2)
    const b = textoBanner(s, 'produtorConsumidor')
    expect(b?.texto).toBe('Terminou, mas count = 2 (deveria ser 0): 2 atualização(ões) perdida(s).')
    expect(b?.cor).toBe('laranja')
  })

  test('filósofos concluídos', () => {
    const b = textoBanner(ultimo('jfGarcom'), 'filosofos')
    expect(b?.texto).toBe('Concluído: todos comeram, 15 refeições, sem deadlock.')
    expect(b?.cor).toBe('verde')
  })

  test('passo intermediário não tem faixa', () => {
    expect(textoBanner(executar(criarCenario('jfGarcom'), 1)[3], 'filosofos')).toBeNull()
  })
})
