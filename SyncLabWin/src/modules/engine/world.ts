import type { SemaforoDef, Snapshot, ThreadState, World } from './types'

export function criarWorld(semaforos: SemaforoDef[], condicoes: string[] = []): World {
  return {
    sems: semaforos.map((s) => s.valor),
    semNomes: semaforos.map((s) => s.nome),
    semBinario: semaforos.map((s) => s.binario),
    semDono: semaforos.map(() => null),
    cvNomes: [...condicoes],
    cvFilas: condicoes.map(() => []),
    vars: {},
    arrays: {},
    threads: [],
  }
}

export function criarThread(
  t: Pick<ThreadState, 'id' | 'nome' | 'papel' | 'prog'> & Partial<Pick<ThreadState, 'regs' | 'fase'>>,
): ThreadState {
  return { pc: 0, regs: {}, cvEspera: null, fase: 'inicio', terminou: false, passosBloqueado: 0, ...t }
}

/** Equivalente a `w["x"]` do Swift: valor ausente vale 0 (sem criar a chave). */
export function getVar(w: World, nome: string): number {
  return w.vars[nome] ?? 0
}

export function setVar(w: World, nome: string, valor: number): void {
  w.vars[nome] = valor
}

export function incVar(w: World, nome: string, delta = 1): void {
  w.vars[nome] = getVar(w, nome) + delta
}

/** Equivalente a `regs[k, default: 0]`. */
export function getReg(w: World, t: number, nome: string): number {
  return w.threads[t].regs[nome] ?? 0
}

export function incReg(w: World, t: number, nome: string, delta = 1): void {
  w.threads[t].regs[nome] = getReg(w, t, nome) + delta
}

export function isDeadlock(s: Snapshot): boolean {
  return s.travado && s.ciclo.length > 0
}
