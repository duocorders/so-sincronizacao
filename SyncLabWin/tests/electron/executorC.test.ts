import { copyFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import { rodarBinario } from '../../electron/executorC'
import { GerenciadorC } from '../../electron/gerenciador'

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

  // Arquivo que o sistema se recusa a executar: o spawn lança na hora em vez de emitir 'error',
  // como acontece no Windows quando o antivírus bloqueia o .exe.
  test('programa bloqueado pelo sistema vira mensagem de erro, sem derrubar o app', async () => {
    const caminho = join(pasta, 'bloqueado')
    writeFileSync(caminho, Buffer.from([0xcf, 0xfa, 0xed, 0xfe, 0, 0, 0, 0]), { mode: 0o755 })
    const enviados: [string, unknown][] = []
    await new Promise<void>((resolve) => {
      new GerenciadorC().rodar(caminho, env, (canal, dado) => {
        enviados.push([canal, dado])
        if (canal === 'synclab:fim') resolve()
      })
    })
    expect(enviados[0][0]).toBe('synclab:erro')
    expect(enviados[0][1]).toContain('Falha ao executar')
    expect(enviados[1]).toEqual(['synclab:fim', -1])
  })
})
