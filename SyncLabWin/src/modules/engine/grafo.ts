import type { Aresta } from './types'

/** Ciclo no grafo de espera (tradução de `GrafoEspera` em Estado.swift). Cada thread espera no máximo um recurso. */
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
