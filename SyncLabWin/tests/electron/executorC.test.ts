import { copyFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { rodarBinario } from '../../electron/executorC'

const raiz = join(__dirname, '..', '..', '..')
const temp = mkdtempSync(join(tmpdir(), 'synclab-'))
const pasta = join(temp, 'Área de Trabalho', 'x y')
mkdirSync(pasta, { recursive: true })
afterAll(() => rmSync(temp, { recursive: true, force: true }))

function copiar(binario: string): string {
  const destino = join(pasta, binario)
  copyFileSync(join(raiz, 'bin', binario), destino)
  return destino
}

const env = { ...process.env, SYNCLAB_TRACE: '1', SYNCLAB_TRACE_MAX: '5000' }

describe('rodarBinario', () => {
  test('roda de caminho com espaço e acento e o printf chega antes do fim (stdout sem buffer)', async () => {
    const caminho = copiar('jf_deadlock')
    const linhas: { texto: string; t: number }[] = []
    const fim = await new Promise<{ codigo: number | null; t: number }>((resolve) => {
      rodarBinario(caminho, env, (l) => linhas.push({ texto: l, t: Date.now() }), (codigo) => resolve({ codigo, t: Date.now() }))
    })
    const printf = linhas.filter((l) => !l.texto.startsWith('@@ '))
    expect(linhas.some((l) => l.texto.startsWith('@@ '))).toBe(true)
    expect(printf.some((l) => l.texto.includes('DEADLOCK DETECTADO'))).toBe(true)
    expect(fim.t - printf[0].t).toBeGreaterThan(200)
  })

  test('parar() mata o processo (o deadlock nunca terminaria sozinho a tempo)', async () => {
    const caminho = copiar('jf_deadlock')
    let pid = 0
    const fim = await new Promise<number | null>((resolve) => {
      const h = rodarBinario(caminho, env, () => {}, resolve)
      pid = h.pid ?? 0
      setTimeout(() => h.parar(), 100)
    })
    expect(fim).toBeNull() // morto por sinal, não saiu sozinho
    expect(() => process.kill(pid, 0)).toThrow()
  })
})
