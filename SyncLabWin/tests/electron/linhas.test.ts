import { describe, expect, test } from 'vitest'
import { DivisorLinhas } from '../../electron/linhas'

describe('DivisorLinhas', () => {
  test('caractere UTF-8 partido entre dois chunks não vira �', () => {
    const bytes = Buffer.from('comendo é\r\nok', 'utf8')
    const corte = bytes.indexOf(0xc3) + 1 // no meio do "é"
    const d = new DivisorLinhas()
    expect(d.push(bytes.subarray(0, corte))).toEqual([])
    expect(d.push(bytes.subarray(corte))).toEqual(['comendo é'])
    expect(d.flush()).toEqual(['ok'])
  })

  test('várias linhas num chunk e linha vazia preservada', () => {
    const d = new DivisorLinhas()
    expect(d.push(Buffer.from('a\n\nb\n'))).toEqual(['a', '', 'b'])
    expect(d.flush()).toEqual([])
  })
})
