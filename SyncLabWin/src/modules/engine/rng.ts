const MASK = (1n << 64n) - 1n

/** Tradução exata do SplitMix64 de Engine.swift (aritmética de 64 bits com wrap). */
export class SplitMix64 {
  private state: bigint

  constructor(state: bigint) {
    this.state = state & MASK
  }

  next(): bigint {
    this.state = (this.state + 0x9e3779b97f4a7c15n) & MASK
    let z = this.state
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK
    return z ^ (z >> 31n)
  }

  /** Mesmo algoritmo de `next(upperBound:)` do Swift (Lemire), usado por `randomElement(using:)`. */
  nextBelow(upper: number): number {
    const u = BigInt(upper)
    let m = this.next() * u
    if ((m & MASK) < u) {
      const t = ((1n << 64n) - u) % u
      while ((m & MASK) < t) m = this.next() * u
    }
    return Number(m >> 64n)
  }
}
