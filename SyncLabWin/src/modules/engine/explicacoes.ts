import type { ProblemaId, VersaoId } from './catalogo'
import { VERSOES } from './catalogo'

// Textos didáticos (tradução de Explicacoes.swift).

export const COMO_FUNCIONA: Record<VersaoId, string[]> = {
  jfDeadlock: [
    'Cada filósofo (uma thread real) pega o garfo da ESQUERDA e depois o da DIREITA.',
    'Na 1ª refeição, uma barreira faz todos começarem juntos e uma pausa dá tempo de todos pegarem o garfo esquerdo. Isso só garante que o problema apareça sempre.',
    'Cada um fica segurando um garfo e esperando o do vizinho. Uma thread monitor vê que ninguém avançou em 4 s, acusa DEADLOCK e encerra o programa.',
  ],
  jfGrafo: [
    'Mesmo erro (esquerda e depois direita) e o mesmo empurrão inicial para o ciclo se formar.',
    'Cada filósofo anota qual garfo está esperando, e o programa sabe quem segura cada garfo.',
    'Uma thread detectora monta o grafo de espera (A → B: A espera um garfo que está com B). Se achar um ciclo, é prova de deadlock: imprime a cadeia e encerra.',
  ],
  jfGarcom: [
    'Antes de pegar garfos, o filósofo pede permissão a um garçom (sem_wait).',
    'O garçom é um semáforo com 4 vagas: no máximo 4 dos 5 filósofos tentam comer ao mesmo tempo.',
    'Com 5 garfos e no máximo 4 pessoas, sempre sobra alguém que consegue os dois garfos.',
  ],
  jfOrdenacao: [
    'Os garfos são numerados de 0 a 4. Cada filósofo pega primeiro o de MENOR número.',
    'O F4 pega o garfo 0 antes do 4, ao contrário dos outros.',
    'Com uma ordem global, é impossível formar um ciclo de espera.',
  ],
  pcQuebrada: [
    'Produtores e consumidores mexem no buffer e no count sem nenhum mutex.',
    'count++ parece uma instrução só, mas são 3: ler, somar e escrever.',
    'Se duas threads se intercalam nesses 3 passos, uma atualização sobrescreve a outra.',
  ],
  pcCorrigida: [
    'O mutex garante que só uma thread mexe no buffer por vez.',
    'Se o buffer está cheio, o produtor dorme em not_full; se está vazio, o consumidor dorme em not_empty.',
    'pthread_cond_wait solta o mutex enquanto dorme e o readquire ao acordar. Por isso fica dentro de um while.',
  ],
  lePrioLeitor: [
    'O primeiro leitor a entrar trava wrt, bloqueando os escritores.',
    'Os leitores seguintes entram direto, só incrementando read_count.',
    'O último leitor a sair libera wrt. O escritor precisa de wrt para escrever sozinho.',
  ],
  lePrioEscritor: [
    'Um semáforo extra, read_try, controla a entrada de leitores.',
    'Quando chega o primeiro escritor, ele trava read_try e nenhum leitor NOVO entra.',
    'Os leitores que já estão dentro terminam, e então o escritor entra.',
  ],
}

export const RESULTADO_ESPERADO: Record<VersaoId, string> = {
  jfDeadlock: 'Deve TRAVAR: os 5 filósofos ficam bloqueados (vermelho), cada um com um garfo, e aparece o ciclo F0 → F1 → F2 → F3 → F4 → F0. Depois de uns 4 s o programa C imprime "DEADLOCK DETECTADO" e é encerrado.',
  jfGrafo: 'Deve TRAVAR, e o programa C prova isso sem esperar tempo nenhum: imprime "Filósofo 0 espera pelo garfo que Filósofo 1 segura…" até a cadeia voltar ao Filósofo 0.',
  jfGarcom: 'Nunca deve travar. Cada filósofo come 5 vezes, e no máximo 4 estão "tentando" ao mesmo tempo.',
  jfOrdenacao: 'Nunca deve travar. Cada filósofo come 5 vezes, e o ciclo de espera nunca se fecha.',
  pcQuebrada: 'Deve dar ERRADO: os totais saem diferentes de 80 000, count final não é 0, e os números mudam cada vez que você roda. A tela anima só os primeiros 400 eventos.',
  pcCorrigida: 'Deve dar CERTO: 80 000 produzidos, 80 000 consumidos, somas iguais e count final 0, em toda execução. A tela anima só os primeiros 400 eventos.',
  lePrioLeitor: 'Nunca há leitor e escritor juntos (violações = 0). Os escritores podem esperar bastante (veja o ⏳ ao lado deles).',
  lePrioEscritor: 'Nunca há leitor e escritor juntos (violações = 0). Agora são os leitores que esperam mais quando há escritores.',
}

const O_QUE_OBSERVAR: Record<ProblemaId, string[]> = {
  filosofos: [
    'Cores dos filósofos: azul pensando, laranja com fome, verde comendo, vermelho bloqueado.',
    'Garfo perto de um filósofo = está com ele. Garfo no meio = livre.',
    'Setas tracejadas = quem espera quem. Setas vermelhas grossas = ciclo (deadlock).',
    'Condições de Coffman: as 4 precisam valer para haver deadlock.',
    'Saída do programa C (painel lateral): a mensagem do monitor ou do detector aparece em vermelho.',
  ],
  produtorConsumidor: [
    'Buffer: as caixas verdes têm itens. in ↓ é onde o próximo item entra, out ↑ é de onde o próximo sai.',
    'count deve ser sempre igual às posições ocupadas. Se ficar vermelho, houve race condition.',
    'Saída do programa C (painel lateral): os totais finais. É ali que a race condition aparece.',
  ],
  leitoresEscritores: [
    'Caixa do dado: azul = leitores lendo, roxo = escritor escrevendo.',
    'Fila de espera: quem está bloqueado agora.',
    '⏳ na lista de threads: por quantos eventos cada uma ficou bloqueada (mostra a inanição).',
  ],
}

export function oQueObservar(v: VersaoId): string[] {
  return O_QUE_OBSERVAR[VERSOES[v].problema]
}

export const AJUDA_CONTROLES: { icone: string; texto: string }[] = [
  { icone: 'terminal.fill', texto: 'Rodar programa C: roda o binário com threads reais (Ctrl+Enter)' },
  { icone: 'play.fill', texto: 'Reproduzir/Pausar: mostra sozinho o que as threads fizeram (espaço)' },
  { icone: 'backward.frame.fill', texto: 'Voltar: um evento para trás (←)' },
  { icone: 'forward.frame.fill', texto: 'Avançar: um evento para frente (→)' },
  { icone: 'backward.end.fill', texto: 'Início: volta ao começo da execução' },
  { icone: 'forward.end.fill', texto: 'Fim: pula para o resultado final' },
]
