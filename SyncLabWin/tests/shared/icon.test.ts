import { describe, expect, test } from 'vitest'
import { ICONES } from '@/shared/ui/icones'
import { AJUDA_CONTROLES, VERSOES } from '@/modules/engine'

// Todos os SF Symbols usados em Views.swift / Model.swift / Explicacoes.swift.
const usados = [
  'terminal', 'slider.horizontal.below.rectangle', 'exclamationmark.octagon.fill', 'hourglass', 'checkmark.seal.fill',
  'xmark.circle.fill', 'checkmark.circle.fill', 'circle', 'fork.knife', 'person.fill', 'lock.fill', 'checkmark',
  'person.badge.key', 'arrow.down.circle.fill', 'arrow.up.circle.fill', 'lock.open', 'moon.zzz', 'book.fill', 'pencil',
  'cylinder.split.1x2', 'book', 'exclamationmark.shield', 'play.circle', 'pencil.circle.fill', 'backward.end.fill',
  'backward.frame.fill', 'play.fill', 'pause.fill', 'forward.frame.fill', 'forward.end.fill', 'tortoise', 'hare',
  'shuffle', 'gearshape.2', 'exclamationmark.triangle', 'checkmark.seal', 'eye', 'questionmark.circle',
  'play.circle.fill', 'circle.dotted', 'stop.fill', 'terminal.fill',
]

describe('ícones', () => {
  test('todo SF Symbol usado tem um ícone equivalente', () => {
    const todos = [...usados, ...Object.values(VERSOES).map((v) => v.icone), ...AJUDA_CONTROLES.map((c) => c.icone)]
    expect(todos.filter((n) => !(n in ICONES))).toEqual([])
  })
})
