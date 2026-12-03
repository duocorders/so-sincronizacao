import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TraceReal, type Snapshot, type VersaoId } from '@/modules/engine'

/** Passos de uma execução real capturada (tests/fixtures/real/<binario>.txt). */
export function passosDoTrace(binario: string, versao: VersaoId): { passos: Snapshot[]; saida: string[] } {
  const linhas = readFileSync(join(__dirname, '..', 'fixtures', 'real', `${binario}.txt`), 'utf8').split('\n')
  const trace = new TraceReal(versao)
  const saida: string[] = []
  for (const l of linhas) {
    if (l.startsWith('@@ ')) trace.processar(l.slice(3))
    else saida.push(l)
  }
  const deadlock = saida.some((l) => l.includes('DEADLOCK DETECTADO'))
  trace.finalizar(deadlock, deadlock ? 1 : 0)
  return { passos: trace.passos, saida }
}
