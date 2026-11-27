// Catálogo de algoritmos da barra lateral (tradução de Model.swift + Explicacoes.swift + ExecutorC.swift).

export type ProblemaId = 'filosofos' | 'produtorConsumidor' | 'leitoresEscritores'
export type VersaoId =
  | 'jfDeadlock' | 'jfGrafo' | 'jfGarcom' | 'jfOrdenacao'
  | 'pcQuebrada' | 'pcCorrigida'
  | 'lePrioLeitor' | 'lePrioEscritor'

export interface ProblemaInfo {
  titulo: string
  descricao: string
  versoes: VersaoId[]
}

export interface VersaoInfo {
  titulo: string
  problema: ProblemaId
  /** Nome do SF Symbol original (mapeado para um ícone em shared/ui/Icon). */
  icone: string
  arquivoC: string
  binario: string
  resumo: string
  subtitulo: string
  ehProblema: boolean
  /** Índice da condição de Coffman que a versão quebra, se alguma. */
  coffmanQuebrada: number | null
}

export const ORDEM_PROBLEMAS: ProblemaId[] = ['filosofos', 'produtorConsumidor', 'leitoresEscritores']

export const PROBLEMAS: Record<ProblemaId, ProblemaInfo> = {
  filosofos: {
    titulo: 'Jantar dos Filósofos',
    descricao: '5 filósofos à mesa com 5 garfos. Para comer, cada um precisa dos 2 garfos vizinhos. Mostra deadlock e como evitá-lo.',
    versoes: ['jfDeadlock', 'jfGrafo', 'jfGarcom', 'jfOrdenacao'],
  },
  produtorConsumidor: {
    titulo: 'Produtor-Consumidor',
    descricao: 'Produtores colocam itens num buffer de 5 posições e consumidores os retiram. Mostra race condition e sincronização com mutex e variáveis de condição.',
    versoes: ['pcQuebrada', 'pcCorrigida'],
  },
  leitoresEscritores: {
    titulo: 'Leitores-Escritores',
    descricao: 'Vários leitores podem ler juntos, mas um escritor precisa de acesso exclusivo. Mostra exclusão mútua e inanição (starvation).',
    versoes: ['lePrioLeitor', 'lePrioEscritor'],
  },
}

export const VERSOES: Record<VersaoId, VersaoInfo> = {
  jfDeadlock: {
    titulo: 'Deadlock', problema: 'filosofos', icone: 'lock.trianglebadge.exclamationmark',
    arquivoC: 'jantar_filosofos/versao_deadlock.c', binario: 'jf_deadlock',
    resumo: 'Todos pegam o garfo esquerdo e depois o direito. Uma barreira força a intercalação ruim: o deadlock acontece sempre.',
    subtitulo: 'Trava sempre: o problema', ehProblema: true, coffmanQuebrada: null,
  },
  jfGrafo: {
    titulo: 'Grafo (detecção)', problema: 'filosofos', icone: 'point.3.connected.trianglepath.dotted',
    arquivoC: 'jantar_filosofos/versao_deadlock_grafo.c', binario: 'jf_deadlock_grafo',
    resumo: 'Mesma estratégia, sem barreira. O escalonador decide; o grafo de espera prova o deadlock quando surge um ciclo. Troque a semente.',
    subtitulo: 'Detecta o ciclo de espera', ehProblema: true, coffmanQuebrada: null,
  },
  jfGarcom: {
    titulo: 'Garçom', problema: 'filosofos', icone: 'person.badge.key',
    arquivoC: 'jantar_filosofos/versao_garcom.c', binario: 'jf_garcom',
    resumo: 'Um garçom (semáforo com N−1 vagas) impede que os 5 se sentem juntos: a espera circular nunca se fecha.',
    subtitulo: 'Solução: limita a 4 à mesa', ehProblema: false, coffmanQuebrada: 3,
  },
  jfOrdenacao: {
    titulo: 'Ordenação de recursos', problema: 'filosofos', icone: 'list.number',
    arquivoC: 'jantar_filosofos/versao_ordenacao_recursos.c', binario: 'jf_ordenacao',
    resumo: 'Cada um pega primeiro o garfo de menor número. A ordem global de recursos impede o ciclo.',
    subtitulo: 'Solução: ordem global dos garfos', ehProblema: false, coffmanQuebrada: 3,
  },
  pcQuebrada: {
    titulo: 'Quebrada', problema: 'produtorConsumidor', icone: 'exclamationmark.triangle',
    arquivoC: 'produtor_consumidor/versao_quebrada.c', binario: 'pc_quebrada',
    resumo: 'Sem mutex: count++ e count-- são ler/somar/escrever e se intercalam. Atualizações se perdem.',
    subtitulo: 'Sem proteção: perde dados', ehProblema: true, coffmanQuebrada: null,
  },
  pcCorrigida: {
    titulo: 'Corrigida', problema: 'produtorConsumidor', icone: 'checkmark.shield',
    arquivoC: 'produtor_consumidor/versao_corrigida.c', binario: 'pc_corrigida',
    resumo: 'Mutex protege o buffer; variáveis de condição fazem produtor/consumidor dormirem quando cheio/vazio.',
    subtitulo: 'Mutex + variáveis de condição', ehProblema: false, coffmanQuebrada: null,
  },
  lePrioLeitor: {
    titulo: 'Prioridade leitor', problema: 'leitoresEscritores', icone: 'book',
    arquivoC: 'leitores_escritores/prioridade_leitor.c', binario: 'le_prioridade_leitor',
    resumo: 'Primeiro leitor bloqueia escritores, último libera. Leitores contínuos podem causar inanição de escritores.',
    subtitulo: 'Escritores podem passar fome', ehProblema: false, coffmanQuebrada: null,
  },
  lePrioEscritor: {
    titulo: 'Prioridade escritor', problema: 'leitoresEscritores', icone: 'pencil',
    arquivoC: 'leitores_escritores/prioridade_escritor.c', binario: 'le_prioridade_escritor',
    resumo: 'read_try barra novos leitores assim que um escritor chega. Escritores passam na frente.',
    subtitulo: 'Escritores passam na frente', ehProblema: false, coffmanQuebrada: null,
  },
}
