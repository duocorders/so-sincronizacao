import { describe, expect, test } from 'vitest'
import { criarCenario, executar, getVar, isDeadlock, type VersaoId } from '@/modules/engine'

// Porte de SyncLab/Tests/SyncLabTests/CenariosTests.swift
const sementes = Array.from({ length: 60 }, (_, i) => i + 1)
const ultimo = <T>(a: T[]): T => a[a.length - 1]

describe('cenários', () => {
  test('deadlock sempre forma ciclo', () => {
    for (const s of sementes) {
      const fim = ultimo(executar(criarCenario('jfDeadlock'), s))
      expect(isDeadlock(fim), `semente ${s}`).toBe(true)
      expect(fim.ciclo.length).toBe(5)
    }
  })

  test.each<VersaoId>(['jfGarcom', 'jfOrdenacao'])('soluções nunca travam: %s', (v) => {
    for (const s of sementes) {
      const passos = executar(criarCenario(v), s, 5000)
      expect(ultimo(passos).concluido, `${v} semente ${s}`).toBe(true)
      expect(passos.every((p) => p.ciclo.length === 0)).toBe(true)
    }
  })

  test('grafo detecta deadlock em alguma semente', () => {
    expect(sementes.some((s) => isDeadlock(ultimo(executar(criarCenario('jfGrafo'), s, 5000))))).toBe(true)
  })

  test('produtor-consumidor corrigido é consistente', () => {
    for (const s of sementes) {
      const fim = ultimo(executar(criarCenario('pcCorrigida'), s, 5000))
      expect(fim.concluido).toBe(true)
      expect(getVar(fim.world, 'count')).toBe(0)
      expect(getVar(fim.world, 'consumidos')).toBe(getVar(fim.world, 'esperado'))
    }
  })

  test('produtor-consumidor quebrado perde atualizações', () => {
    const perdeu = sementes.some((s) =>
      executar(criarCenario('pcQuebrada'), s, 5000).some((p) => getVar(p.world, 'perdidas') > 0),
    )
    expect(perdeu).toBe(true)
  })

  test.each<VersaoId>(['lePrioLeitor', 'lePrioEscritor'])('leitores-escritores sem violação: %s', (v) => {
    for (const s of sementes) {
      const passos = executar(criarCenario(v), s, 5000)
      expect(ultimo(passos).concluido, `${v} semente ${s}`).toBe(true)
      expect(passos.every((p) => getVar(p.world, 'violacoes') === 0)).toBe(true)
    }
  })
})
