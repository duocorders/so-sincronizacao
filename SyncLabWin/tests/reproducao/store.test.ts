// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createReproducaoStore, selecionarAtual, useTocar } from '@/modules/reproducao/store'
import { passosDoTrace } from '../helpers/traces'

const { passos } = passosDoTrace('jf_garcom', 'jfGarcom')

describe('store da reprodução', () => {
  afterEach(() => vi.useRealTimers())

  test('avancar no último evento para de tocar e não passa do fim', () => {
    const s = createReproducaoStore('jfGarcom', passos)
    s.getState().irParaFim()
    s.getState().setTocando(true)
    s.getState().avancar()
    expect(s.getState().indice).toBe(passos.length - 1)
    expect(s.getState().tocando).toBe(false)
  })

  test('voltar no evento 0 fica em 0', () => {
    const s = createReproducaoStore('jfGarcom', passos)
    s.getState().voltar()
    expect(s.getState().indice).toBe(0)
  })

  test('carregar com vários eventos começa a tocar; com um só, não', () => {
    const s = createReproducaoStore('jfGarcom', passos.slice(0, 1))
    s.getState().carregar(passos.slice(0, 3), true)
    expect(s.getState().indice).toBe(0)
    expect(s.getState().tocando).toBe(true)
    s.getState().carregar(passos.slice(0, 1), true)
    expect(s.getState().tocando).toBe(false)
    expect(selecionarAtual(s.getState())).toBe(passos[0])
  })

  test('useTocar em velocidade 8 para no último evento e não roda depois de desmontar', () => {
    vi.useFakeTimers()
    const s = createReproducaoStore('jfGarcom', passos)
    const n = passos.length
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
