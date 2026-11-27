import { describe, expect, test } from 'vitest'
import { SplitMix64 } from '@/modules/engine'

// Valores impressos pelo SplitMix64 de Engine.swift (Swift).
describe('SplitMix64', () => {
  test('mesma sequência do Swift para a semente 1', () => {
    const r = new SplitMix64(1n)
    expect([r.next(), r.next(), r.next()]).toEqual([10451216379200822465n, 13757245211066428519n, 17911839290282890590n])
  })
  test('mesma sequência do Swift para a semente 42', () => {
    const r = new SplitMix64(42n)
    expect([r.next(), r.next(), r.next()]).toEqual([13679457532755275413n, 2949826092126892291n, 5139283748462763858n])
  })
  test('nextBelow replica randomElement(using:) do Swift', () => {
    const r = new SplitMix64(7n)
    expect(Array.from({ length: 10 }, () => r.nextBelow(7))).toEqual([2, 0, 6, 4, 3, 1, 3, 2, 0, 2])
  })
})
