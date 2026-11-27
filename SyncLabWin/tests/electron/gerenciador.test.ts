import { describe, expect, test } from 'vitest'
import { GerenciadorC } from '../../electron/gerenciador'
import type { ProcessoC } from '../../electron/executorC'

// Processo falso: guarda os callbacks para o teste disparar linha/fim quando quiser.
function fabricaFalsa() {
  const criados: { linha: (l: string) => void; fim: (c: number | null) => void; parado: boolean }[] = []
  const rodar = (_c: string, _e: NodeJS.ProcessEnv, linha: (l: string) => void, fim: (c: number | null) => void): ProcessoC => {
    const p = { linha, fim, parado: false }
    criados.push(p)
    return { pid: criados.length, parar: () => { p.parado = true } }
  }
  return { criados, rodar }
}

describe('GerenciadorC', () => {
  test('parar mata o processo e o fim ainda chega ao renderer', () => {
    const { criados, rodar } = fabricaFalsa()
    const enviados: [string, unknown][] = []
    const g = new GerenciadorC(rodar)
    g.rodar('/bin/x', {}, (canal, dado) => enviados.push([canal, dado]))
    g.parar()
    expect(criados[0].parado).toBe(true)
    criados[0].fim(null)
    expect(enviados).toContainEqual(['synclab:fim', null])
  })

  test('processo substituído por outro não envia mais nada', () => {
    const { criados, rodar } = fabricaFalsa()
    const enviados: [string, unknown][] = []
    const g = new GerenciadorC(rodar)
    const enviar = (canal: string, dado: unknown) => enviados.push([canal, dado])
    g.rodar('/bin/a', {}, enviar)
    g.rodar('/bin/b', {}, enviar)
    expect(criados[0].parado).toBe(true)
    criados[0].linha('velha')
    criados[0].fim(0)
    expect(enviados).toEqual([])
    criados[1].linha('nova')
    expect(enviados).toEqual([['synclab:linha', 'nova']])
  })

  test('descartar (fechar janela/navegar) mata sem enviar fim', () => {
    const { criados, rodar } = fabricaFalsa()
    const enviados: [string, unknown][] = []
    const g = new GerenciadorC(rodar)
    g.rodar('/bin/a', {}, (c, d) => enviados.push([c, d]))
    g.descartar()
    criados[0].fim(null)
    expect(criados[0].parado).toBe(true)
    expect(enviados).toEqual([])
  })
})
