import { getVar, isDeadlock, type ProblemaId, type Snapshot } from '@/modules/engine'

export type CorSistema = 'vermelho' | 'laranja' | 'verde' | 'azul' | 'roxo' | 'teal' | 'cinza' | 'secundario'

export function corCss(c: CorSistema): string {
  return c === 'secundario' ? 'var(--texto-2)' : `var(--${c})`
}

export interface FaixaBanner {
  texto: string
  icone: string
  cor: CorSistema
}

/** Faixa do topo da tela de execução (tradução de `Banner` em Views.swift). */
export function textoBanner(s: Snapshot, problema: ProblemaId): FaixaBanner | null {
  if (isDeadlock(s)) {
    const nomes = [...s.ciclo, s.ciclo[0]].map((i) => s.world.threads[i].nome).join(' → ')
    return { texto: `DEADLOCK: espera circular ${nomes}`, icone: 'exclamationmark.octagon.fill', cor: 'vermelho' }
  }
  if (s.travado) return { texto: 'TRAVADO: nenhuma thread consegue avançar', icone: 'hourglass', cor: 'laranja' }
  if (s.concluido) {
    const v = (k: string) => getVar(s.world, k)
    return { texto: mensagemFim(s, problema), icone: 'checkmark.seal.fill', cor: v('perdidas') > 0 ? 'laranja' : 'verde' }
  }
  return null
}

function mensagemFim(s: Snapshot, problema: ProblemaId): string {
  const v = (k: string) => getVar(s.world, k)
  switch (problema) {
    case 'filosofos':
      return `Concluído: todos comeram, ${v('refeicoes')} refeições, sem deadlock.`
    case 'produtorConsumidor':
      return v('perdidas') > 0
        ? `Terminou, mas count = ${v('count')} (deveria ser 0): ${v('perdidas')} atualização(ões) perdida(s).`
        : `Concluído: ${v('consumidos')} itens consumidos, count = ${v('count')}.`
    case 'leitoresEscritores':
      return `Concluído: ${v('escritas')} escritas, ${v('violacoes')} violações de exclusão.`
  }
}
