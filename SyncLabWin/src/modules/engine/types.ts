export interface ThreadState {
  id: number
  nome: string
  /** "filosofo", "produtor", "consumidor", "leitor", "escritor" */
  papel: string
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

export interface SemaforoDef {
  nome: string
  valor: number
  binario: boolean
}
