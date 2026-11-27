import type { SimView } from '../useSim'

export type EstadoFilosofo = 'pensando' | 'comFome' | 'comendo' | 'bloqueado' | 'satisfeito'

export const ESTADOS_FILOSOFO: EstadoFilosofo[] = ['pensando', 'comFome', 'comendo', 'bloqueado', 'satisfeito']

export const ROTULO_ESTADO: Record<EstadoFilosofo, string> = {
  pensando: 'Pensando',
  comFome: 'Com fome',
  comendo: 'Comendo',
  bloqueado: 'Bloqueado',
  satisfeito: 'Satisfeito',
}

export const COR_ESTADO: Record<EstadoFilosofo, string> = {
  pensando: 'var(--cor-pensando)',
  comFome: 'var(--cor-fome)',
  comendo: 'var(--cor-comendo)',
  bloqueado: 'var(--cor-bloqueado)',
  satisfeito: 'var(--cor-satisfeito)',
}

export const ICONE_ESTADO: Record<EstadoFilosofo, string> = {
  pensando: 'person.fill',
  comFome: 'person.fill',
  comendo: 'fork.knife',
  bloqueado: 'lock.fill',
  satisfeito: 'checkmark',
}

export function estadoFilosofo(v: SimView, i: number): EstadoFilosofo {
  const th = v.atual.world.threads[i]
  if (th.terminou) return 'satisfeito'
  if (v.bloqueada(i)) return 'bloqueado'
  return (ESTADOS_FILOSOFO as string[]).includes(th.fase) ? (th.fase as EstadoFilosofo) : 'pensando'
}

export function gradiente(cor: string): string {
  return `linear-gradient(to bottom, color-mix(in srgb, ${cor} 80%, white), ${cor})`
}

export function corPapel(papel: string): string {
  switch (papel) {
    case 'produtor': return 'var(--cor-produtor)'
    case 'consumidor': return 'var(--cor-consumidor)'
    case 'leitor': return 'var(--cor-leitor)'
    case 'escritor': return 'var(--cor-escritor)'
    default: return 'var(--destaque)'
  }
}

export function iconePapel(papel: string): string {
  switch (papel) {
    case 'produtor': return 'arrow.down.circle.fill'
    case 'consumidor': return 'arrow.up.circle.fill'
    case 'leitor': return 'book.fill'
    case 'escritor': return 'pencil.circle.fill'
    default: return 'person.fill'
  }
}

export function suave(cor: string, pct: number): string {
  return `color-mix(in srgb, ${cor} ${pct}%, transparent)`
}
