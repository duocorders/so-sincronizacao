import { SplitMix64 } from './rng'
import type { Aresta, Cenario, Op, Program, Snapshot, World } from './types'

// Motor de simulação determinística (tradução de Executor em Engine.swift).
// A cada passo o escalonador (aleatório, com semente) escolhe uma thread executável e roda UMA instrução.

export function executar(cenario: Cenario, semente: number, maxPassos = 5000): Snapshot[] {
  const w = structuredClone(cenario.world)
  const progs = cenario.programas
  const rng = new SplitMix64(BigInt(semente))

  for (let t = 0; t < w.threads.length; t++) resolverSaltos(w, t, progs)
  const passos = [snapshot(w, progs, null, `Início: ${w.threads.length} threads criadas.`, 'pthread_create(...);')]

  for (let i = 0; i < maxPassos; i++) {
    const prontas = w.threads.map((_, t) => t).filter((t) => executavel(w, t, progs))
    if (prontas.length === 0) break
    const t = prontas[rng.nextBelow(prontas.length)]
    const th = w.threads[t]
    const instr = progs[th.prog].instrs[th.pc]
    const texto = instr.texto(w, t)
    executarOp(w, t, instr.op, progs)
    for (let j = 0; j < w.threads.length; j++) {
      if (j !== t && !w.threads[j].terminou && !executavel(w, j, progs)) w.threads[j].passosBloqueado += 1
    }
    const s = snapshot(w, progs, t, texto, instr.c)
    passos.push(s)
    if (s.travado || s.concluido) break
  }
  return passos
}

export function executavel(w: World, t: number, progs: Program[]): boolean {
  const th = w.threads[t]
  if (th.terminou || th.cvEspera !== null) return false
  const op = progs[th.prog].instrs[th.pc].op
  switch (op.tipo) {
    case 'wait':
      return w.sems[op.sem] > 0
    case 'await':
      return op.p(w, t)
    default:
      return true
  }
}

function executarOp(w: World, t: number, op: Op, progs: Program[]): void {
  switch (op.tipo) {
    case 'wait':
      w.sems[op.sem] -= 1
      if (w.semBinario[op.sem]) w.semDono[op.sem] = t
      break
    case 'post':
      w.sems[op.sem] += 1
      if (w.semBinario[op.sem]) w.semDono[op.sem] = null
      break
    case 'condWait':
      w.sems[op.mutex] += 1
      w.semDono[op.mutex] = null
      w.cvFilas[op.cv].push(t)
      w.threads[t].cvEspera = op.cv
      break
    case 'signal': {
      const acordada = w.cvFilas[op.cv].shift()
      if (acordada !== undefined) w.threads[acordada].cvEspera = null
      break
    }
    case 'broadcast':
      for (const i of w.cvFilas[op.cv]) w.threads[i].cvEspera = null
      w.cvFilas[op.cv] = []
      break
    case 'act':
      op.f(w, t)
      break
    case 'end':
      w.threads[t].terminou = true
      w.threads[t].fase = 'fim'
      break
    case 'await':
    case 'jump':
    case 'jumpIf':
      break
  }
  if (!w.threads[t].terminou) {
    w.threads[t].pc += 1
    resolverSaltos(w, t, progs)
  }
}

/** Saltos não consomem passo: são resolvidos imediatamente. */
function resolverSaltos(w: World, t: number, progs: Program[]): void {
  const p = progs[w.threads[t].prog]
  for (let i = 0; i < 100; i++) {
    const op = p.instrs[w.threads[t].pc].op
    if (op.tipo === 'jump') w.threads[t].pc = p.labels[op.label]
    else if (op.tipo === 'jumpIf') w.threads[t].pc = op.p(w, t) ? p.labels[op.label] : w.threads[t].pc + 1
    else return
  }
}

export function snapshot(w: World, progs: Program[], ator: number | null, texto: string, c: string): Snapshot {
  const arestas: Aresta[] = []
  for (const th of w.threads) {
    if (th.terminou) continue
    const op = progs[th.prog].instrs[th.pc].op
    if (op.tipo === 'wait' && w.sems[op.sem] === 0) {
      const dono = w.semDono[op.sem]
      if (dono !== null && dono !== th.id) arestas.push({ de: th.id, para: dono })
    }
  }
  const todasFim = w.threads.every((th) => th.terminou)
  const indices = w.threads.map((_, i) => i)
  const travado = !todasFim && !indices.some((i) => executavel(w, i, progs))
  return {
    world: structuredClone(w),
    ator,
    texto,
    linhaC: c,
    arestas,
    ciclo: encontrarCiclo(arestas),
    travado,
    concluido: todasFim,
    statusThreads: indices.map((i) => status(w, i, progs)),
    bloqueadas: indices.filter((i) => !w.threads[i].terminou && !executavel(w, i, progs)),
  }
}

/** Cada thread espera no máximo um recurso, então basta seguir as arestas. */
export function encontrarCiclo(arestas: Aresta[]): number[] {
  const prox = new Map<number, number>()
  for (const a of arestas) if (!prox.has(a.de)) prox.set(a.de, a.para)
  for (const inicio of [...prox.keys()].sort((a, b) => a - b)) {
    const caminho: number[] = []
    let atual = inicio
    let n = prox.get(atual)
    while (n !== undefined) {
      const i = caminho.indexOf(atual)
      if (i >= 0) return caminho.slice(i)
      caminho.push(atual)
      atual = n
      n = prox.get(atual)
    }
  }
  return []
}

function status(w: World, t: number, progs: Program[]): string {
  const th = w.threads[t]
  if (th.terminou) return 'terminou'
  if (th.cvEspera !== null) return `dormindo em ${w.cvNomes[th.cvEspera]}`
  const op = progs[th.prog].instrs[th.pc].op
  if (op.tipo === 'wait' && w.sems[op.sem] === 0) return `bloqueado em ${w.semNomes[op.sem]}`
  if (op.tipo === 'await' && !op.p(w, t)) return 'esperando'
  return 'pronta'
}
