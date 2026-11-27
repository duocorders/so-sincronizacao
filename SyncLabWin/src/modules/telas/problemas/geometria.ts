import { NUM_FILOSOFOS } from '@/modules/engine'

export interface Ponto {
  x: number
  y: number
}

/** Ponto na mesa para a posição angular `f` (em "unidades de filósofo"), como o `pos` de MesaView. */
export function posicaoNaMesa(f: number, raio: number, centro: Ponto, n = NUM_FILOSOFOS): Ponto {
  const a = (f / n) * 2 * Math.PI - Math.PI / 2
  return { x: centro.x + raio * Math.cos(a), y: centro.y + raio * Math.sin(a) }
}

/**
 * Posição angular do garfo, contínua para animar sem dar voltas:
 * livre = entre os dois pratos; com o vizinho esquerdo/direito = encostado nele.
 */
export function fracaoGarfo(g: number, dono: number | null): number {
  if (dono === null) return g + 0.5
  return dono === g ? g + 0.2 : g + 0.8
}
