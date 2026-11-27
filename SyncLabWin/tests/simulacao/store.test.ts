// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createSimulacaoStore, selecionarAtual, useTocar } from '@/modules/simulacao/store'
import type { Snapshot } from '@/modules/engine'

describe('store da simulação', () => {
  afterEach(() => vi.useRealTimers())

  test('avancar no último passo para de tocar e não passa do fim', () => {
    const s = createSimulacaoStore('jfGarcom', { semente: 1 })
    const n = s.getState().passos.length
    s.getState().irParaFim()
    s.getState().setTocando(true)
    s.getState().avancar()
    expect(s.getState().indice).toBe(n - 1)
    expect(s.getState().tocando).toBe(false)
  })

  test('voltar no passo 0 fica em 0', () => {
    const s = createSimulacaoStore('jfGarcom', { semente: 1 })
    s.getState().voltar()
    expect(s.getState().indice).toBe(0)
  })

  test('setSemente regera e zera o índice', () => {
    const s = createSimulacaoStore('jfGrafo', { semente: 1 })
    const antes = s.getState().passos
    s.getState().setIndice(5)
    s.getState().setSemente(7)
    expect(s.getState().indice).toBe(0)
    expect(s.getState().semente).toBe(7)
    expect(s.getState().passos).not.toBe(antes)
  })

  test('carregar com vários passos começa a tocar; com um só, não', () => {
    const s = createSimulacaoStore('jfGarcom', { passos: [] as Snapshot[] })
    const base = createSimulacaoStore('jfGarcom', { semente: 1 }).getState().passos
    s.getState().carregar(base.slice(0, 3), true)
    expect(s.getState().indice).toBe(0)
    expect(s.getState().tocando).toBe(true)
    s.getState().carregar(base.slice(0, 1), true)
    expect(s.getState().tocando).toBe(false)
    expect(selecionarAtual(s.getState())).toBe(base[0])
  })

  test('useTocar em velocidade 8 para no último passo e não roda depois de desmontar', () => {
    vi.useFakeTimers()
    const s = createSimulacaoStore('jfGarcom', { semente: 1 })
    const n = s.getState().passos.length
    s.getState().setVelocidade(8)
    const { unmount } = renderHook(() => useTocar(s))
    act(() => s.getState().setTocando(true))
    act(() => { vi.advanceTimersByTime((n + 5) * 125) })
    expect(s.getState().indice).toBe(n - 1)
    expect(s.getState().tocando).toBe(false)

    s.getState().reiniciar()
    act(() => s.getState().setTocando(true))
    act(() => { vi.advanceTimersByTime(125 * 3) })
    const parado = s.getState().indice
    unmount()
    act(() => { vi.advanceTimersByTime(125 * 10) })
    expect(s.getState().indice).toBe(parado)
  })
})
