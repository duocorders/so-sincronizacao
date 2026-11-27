import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { criarCenario, executar, type VersaoId } from '@/modules/engine'

interface PassoFixture {
  ator: number | null
  texto: string
  linhaC: string
  travado: boolean
  concluido: boolean
  ciclo: number[]
  statusThreads: string[]
  bloqueadas: number[]
  vars: Record<string, number>
}
interface Fixture { versao: VersaoId; semente: number; passos: PassoFixture[] }

const pasta = join(__dirname, '..', 'fixtures')
const arquivos = readdirSync(pasta).filter((f) => f.endsWith('.json'))

describe('paridade com o motor Swift', () => {
  test('existem as 32 fixtures', () => expect(arquivos.length).toBe(32))

  test.each(arquivos)('%s', (arquivo) => {
    const fx = JSON.parse(readFileSync(join(pasta, arquivo), 'utf8')) as Fixture
    const passos = executar(criarCenario(fx.versao), fx.semente)
    const obtido: PassoFixture[] = passos.map((p) => ({
      ator: p.ator,
      texto: p.texto,
      linhaC: p.linhaC,
      travado: p.travado,
      concluido: p.concluido,
      ciclo: p.ciclo,
      statusThreads: p.statusThreads,
      bloqueadas: [...p.bloqueadas].sort((a, b) => a - b),
      vars: p.world.vars,
    }))
    // O JSONEncoder do Swift omite `ator` quando é nil.
    const esperado = fx.passos.map((p) => ({ ...p, ator: p.ator ?? null }))
    expect(obtido.length).toBe(esperado.length)
    obtido.forEach((p, i) => expect(p, `passo ${i}`).toEqual(esperado[i]))
  })
})
