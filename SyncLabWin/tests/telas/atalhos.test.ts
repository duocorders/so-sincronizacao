// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { useAtalhos } from '@/modules/telas/useAtalhos'

function setup() {
  const h = { alternarTocar: vi.fn(), avancar: vi.fn(), voltar: vi.fn(), rodarC: vi.fn() }
  renderHook(() => useAtalhos(h))
  return h
}

const tecla = (alvo: EventTarget, key: string, ctrlKey = false) =>
  alvo.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true, cancelable: true }))

describe('atalhos de teclado', () => {
  test('espaço e setas dentro de um campo de texto não acionam os controles', () => {
    const h = setup()
    const input = document.createElement('input')
    document.body.appendChild(input)
    tecla(input, ' ')
    tecla(input, 'ArrowRight')
    tecla(input, 'ArrowLeft')
    expect(h.alternarTocar).not.toHaveBeenCalled()
    expect(h.avancar).not.toHaveBeenCalled()
    expect(h.voltar).not.toHaveBeenCalled()
    input.remove()
  })

  test('espaço e setas fora de campos acionam os controles', () => {
    const h = setup()
    tecla(document.body, ' ')
    tecla(document.body, 'ArrowRight')
    tecla(document.body, 'ArrowLeft')
    expect(h.alternarTocar).toHaveBeenCalledOnce()
    expect(h.avancar).toHaveBeenCalledOnce()
    expect(h.voltar).toHaveBeenCalledOnce()
  })

  test('Ctrl+Enter roda o programa C', () => {
    const h = setup()
    tecla(document.body, 'Enter', true)
    expect(h.rodarC).toHaveBeenCalledOnce()
  })
})
