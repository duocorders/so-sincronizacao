export interface ThreadState {
  id: number
  nome: string
  /** "filosofo", "produtor", "consumidor", "leitor", "escritor" */
  papel: string
  prog: number
  pc: number
  regs: Record<string, number>
  cvEspera: number | null
  fase: string
  terminou: boolean
  passosBloqueado: number
}

export interface World {
  sems: number[]
  semNomes: string[]
  semBinario: boolean[]
  semDono: (number | null)[]
  cvNomes: string[]
  cvFilas: number[][]
  vars: Record<string, number>
  arrays: Record<string, number[]>
  threads: ThreadState[]
}

export interface Aresta {
  de: number
  para: number
}

export interface Snapshot {
  world: World
  ator: number | null
  texto: string
  linhaC: string
  arestas: Aresta[]
  ciclo: number[]
  /** nenhuma thread pode avançar e nem todas terminaram */
  travado: boolean
  /** todas terminaram */
  concluido: boolean
  statusThreads: string[]
  bloqueadas: number[]
}

export type Acao = (w: World, t: number) => void
export type Predicado = (w: World, t: number) => boolean
export type Texto = (w: World, t: number) => string

export type Op =
  | { tipo: 'wait'; sem: number }
  | { tipo: 'post'; sem: number }
  | { tipo: 'condWait'; cv: number; mutex: number }
  | { tipo: 'signal'; cv: number }
  | { tipo: 'broadcast'; cv: number }
  | { tipo: 'act'; f: Acao }
  | { tipo: 'await'; p: Predicado }
  | { tipo: 'jump'; label: string }
  | { tipo: 'jumpIf'; p: Predicado; label: string }
  | { tipo: 'end' }

export interface Instr {
  op: Op
  c: string
  texto: Texto
}

export interface Program {
  instrs: Instr[]
  labels: Record<string, number>
}

export interface Cenario {
  world: World
  programas: Program[]
}

export interface SemaforoDef {
  nome: string
  valor: number
  binario: boolean
}
