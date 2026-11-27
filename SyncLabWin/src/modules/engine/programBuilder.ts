import type { Acao, Op, Predicado, Program, Texto } from './types'

/** Construtor de programas com rótulos (tradução de ProgramBuilder em Engine.swift). */
export class ProgramBuilder {
  readonly p: Program = { instrs: [], labels: {} }

  label(nome: string): void {
    this.p.labels[nome] = this.p.instrs.length
  }

  add(op: Op, c: string, texto: Texto | string): void {
    const f: Texto = typeof texto === 'string' ? (w, t) => texto.replaceAll('{t}', w.threads[t].nome) : texto
    this.p.instrs.push({ op, c, texto: f })
  }

  wait(s: number, c: string, texto: string): void {
    this.add({ tipo: 'wait', sem: s }, c, texto)
  }

  post(s: number, c: string, texto: string): void {
    this.add({ tipo: 'post', sem: s }, c, texto)
  }

  act(c: string, texto: Texto | string, f: Acao): void {
    this.add({ tipo: 'act', f }, c, texto)
  }

  await(c: string, texto: string, p: Predicado): void {
    this.add({ tipo: 'await', p }, c, texto)
  }

  jump(label: string): void {
    this.add({ tipo: 'jump', label }, '', '')
  }

  jumpIf(label: string, p: Predicado): void {
    this.add({ tipo: 'jumpIf', p, label }, '', '')
  }

  end(texto = '{t} termina.'): void {
    this.add({ tipo: 'end' }, 'return NULL;', texto)
  }

  /** pthread_cond_wait = soltar mutex + dormir na fila da condição + (ao acordar) readquirir o mutex. */
  condWait(cv: number, mutex: number, c: string, texto: string): void {
    this.add({ tipo: 'condWait', cv, mutex }, c, texto)
    this.add({ tipo: 'wait', sem: mutex }, c, '{t} acorda e readquire o mutex.')
  }
}
