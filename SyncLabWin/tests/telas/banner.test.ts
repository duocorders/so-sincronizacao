import { describe, expect, test } from 'vitest'
import { setVar } from '@/modules/engine'
import { textoBanner } from '@/modules/telas/faixa'
import { passosDoTrace } from '../helpers/traces'

const ultimo = (binario: string, versao: Parameters<typeof passosDoTrace>[1]) => {
  const { passos } = passosDoTrace(binario, versao)
  return passos[passos.length - 1]
}

describe('textoBanner', () => {
  test('deadlock real mostra o ciclo fechado', () => {
    const b = textoBanner(ultimo('jf_deadlock', 'jfDeadlock'), 'filosofos')
    expect(b?.texto).toMatch(/^DEADLOCK: espera circular (F\d → ){5}F\d$/)
    expect(b?.cor).toBe('vermelho')
  })

  test('produtor-consumidor com atualizações perdidas', () => {
    const s = structuredClone(ultimo('pc_corrigida', 'pcCorrigida'))
    setVar(s.world, 'perdidas', 2)
    setVar(s.world, 'count', 2)
    const b = textoBanner(s, 'produtorConsumidor')
    expect(b?.texto).toBe('Terminou, mas count = 2 (deveria ser 0): 2 atualização(ões) perdida(s).')
    expect(b?.cor).toBe('laranja')
  })

  test('filósofos do garçom concluídos', () => {
    const b = textoBanner(ultimo('jf_garcom', 'jfGarcom'), 'filosofos')
    expect(b?.texto).toBe('Concluído: todos comeram, 25 refeições, sem deadlock.')
    expect(b?.cor).toBe('verde')
  })

  test('evento intermediário não tem faixa', () => {
    expect(textoBanner(passosDoTrace('jf_garcom', 'jfGarcom').passos[3], 'filosofos')).toBeNull()
  })
})
