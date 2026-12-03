import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { classificar, isDeadlock, TraceReal, type VersaoId } from '@/modules/engine'

// Porte de ExecutorCTests.swift sobre saídas reais capturadas (tests/fixtures/real).
function rodarFixture(binario: string, versao: VersaoId) {
  const linhas = readFileSync(join(__dirname, '..', 'fixtures', 'real', `${binario}.txt`), 'utf8').split('\n')
  const trace = new TraceReal(versao)
  const saida: string[] = []
  for (const l of linhas) {
    if (l.startsWith('@@ ')) trace.processar(l.slice(3))
    else saida.push(l)
  }
  const deadlock = saida.some((l) => l.includes('DEADLOCK DETECTADO'))
  trace.finalizar(deadlock, deadlock ? 1 : 0)
  const passos = trace.passos
  return { saida, passos, ultimo: passos[passos.length - 1] }
}

describe('TraceReal', () => {
  test('produtor-consumidor corrigido consome tudo', () => {
    const { saida, passos } = rodarFixture('pc_corrigida', 'pcCorrigida')
    expect(saida.some((l) => l.includes('TOTAL_CONSUMIDO=80000'))).toBe(true)
    expect(passos.length).toBeGreaterThan(400)
  })

  test('filósofos do garçom terminam com 5 refeições cada', () => {
    const { passos, ultimo } = rodarFixture('jf_garcom', 'jfGarcom')
    expect(ultimo.concluido).toBe(true)
    expect(ultimo.world.threads.every((t) => t.regs['refeicoes'] === 5)).toBe(true)
    expect(passos.some((p) => p.world.semDono[0] !== null)).toBe(true)
  })

  test('deadlock real anima o ciclo de 5', () => {
    const { ultimo } = rodarFixture('jf_deadlock', 'jfDeadlock')
    expect(isDeadlock(ultimo)).toBe(true)
    expect(ultimo.ciclo.length).toBe(5)
  })

  test('classificar segue as regras de ExecutorC', () => {
    expect(classificar('*** DEADLOCK DETECTADO ***')).toBe('erro')
    expect(classificar('resultado inconsistente')).toBe('erro')
    expect(classificar('F1 comendo')).toBe('sucesso')
    expect(classificar('SEM DEADLOCK')).toBe('sucesso')
    expect(classificar('Produtores: 4')).toBe('normal')
  })
})
