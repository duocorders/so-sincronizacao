import { describe, expect, test, vi } from 'vitest'
import { createExecutorStore, type SynclabApi } from '@/modules/execucao-real/store'
import { textoBanner } from '@/modules/telas/faixa'

function apiFalsa() {
  const ouvintes = { linha: new Set<(l: string) => void>(), fim: new Set<(c: number | null) => void>(), erro: new Set<(m: string) => void>() }
  const api: SynclabApi = {
    rodarC: vi.fn(),
    pararC: vi.fn(),
    onLinha: (cb) => { ouvintes.linha.add(cb); return () => ouvintes.linha.delete(cb) },
    onFim: (cb) => { ouvintes.fim.add(cb); return () => ouvintes.fim.delete(cb) },
    onErro: (cb) => { ouvintes.erro.add(cb); return () => ouvintes.erro.delete(cb) },
  }
  const emitir = {
    linha: (l: string) => ouvintes.linha.forEach((f) => f(l)),
    fim: (c: number | null) => ouvintes.fim.forEach((f) => f(c)),
  }
  return { api, emitir, ouvintes }
}

describe('store da execução real', () => {
  test('rodar envia a versão, separa trace de printf e anima ao terminar', () => {
    const { api, emitir } = apiFalsa()
    const ex = createExecutorStore('jfDeadlock', api)
    ex.getState().rodar()
    expect(api.rodarC).toHaveBeenCalledWith('jfDeadlock')
    expect(ex.getState().rodando).toBe(true)
    emitir.linha('@@ PENSA F0')
    emitir.linha('F0 pensando')
    emitir.fim(0)
    const st = ex.getState()
    expect(st.rodando).toBe(false)
    expect(st.eventos).toBe(1)
    expect(st.linhas.map((l) => l.texto)).toEqual(['$ ./bin/jf_deadlock', 'F0 pensando'])
    expect(st.rep.getState().passos.length).toBe(3) // início + PENSA + fim
    expect(st.rep.getState().tocando).toBe(true)
  })

  test('depois de descartada, eventos atrasados não mexem na store', () => {
    const { api, emitir, ouvintes } = apiFalsa()
    const ex = createExecutorStore('jfGarcom', api)
    ex.getState().rodar()
    ex.getState().descartar()
    expect(api.pararC).toHaveBeenCalled()
    emitir.linha('linha atrasada')
    emitir.fim(0)
    expect(ex.getState().linhas.some((l) => l.texto === 'linha atrasada')).toBe(false)
    expect(ouvintes.linha.size + ouvintes.fim.size + ouvintes.erro.size).toBe(0)
  })

  // null = morto pelo "Parar"; -1 = o .exe nem abriu (ex.: bloqueado); 3221225477 = falha de acesso no Windows.
  test.each([null, -1, 3221225477])('programa que não chegou ao fim (código %s) não aparece como concluído', (codigo) => {
    const { api, emitir } = apiFalsa()
    const ex = createExecutorStore('jfDeadlock', api)
    ex.getState().rodar()
    emitir.linha('@@ PENSA F0')
    emitir.fim(codigo)
    const passos = ex.getState().rep.getState().passos
    const ultimo = passos[passos.length - 1]
    expect(ultimo.concluido).toBe(false)
    expect(ultimo.travado).toBe(false)
    expect(ultimo.texto).toContain('não chegou ao fim')
    expect(textoBanner(ultimo, 'filosofos')).toBeNull()
  })

  test('código 0 continua aparecendo como concluído', () => {
    const { api, emitir } = apiFalsa()
    const ex = createExecutorStore('jfGarcom', api)
    ex.getState().rodar()
    emitir.fim(0)
    const passos = ex.getState().rep.getState().passos
    expect(passos[passos.length - 1].concluido).toBe(true)
  })
})
