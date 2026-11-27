import Foundation

// Textos didáticos exibidos na interface: o que cada item faz, como funciona e o que esperar.

extension Problema {
    var descricao: String {
        switch self {
        case .filosofos:
            "5 filósofos à mesa com 5 garfos. Para comer, cada um precisa dos 2 garfos vizinhos. Mostra deadlock e como evitá-lo."
        case .produtorConsumidor:
            "Produtores colocam itens num buffer de 5 posições e consumidores os retiram. Mostra race condition e sincronização com mutex e variáveis de condição."
        case .leitoresEscritores:
            "Vários leitores podem ler juntos, mas um escritor precisa de acesso exclusivo. Mostra exclusão mútua e inanição (starvation)."
        }
    }
}

extension Versao {
    /// Uma linha curta para a barra lateral.
    var subtitulo: String {
        switch self {
        case .jfDeadlock: "Trava sempre: o problema"
        case .jfGrafo: "Detecta o ciclo de espera"
        case .jfGarcom: "Solução: limita a 4 à mesa"
        case .jfOrdenacao: "Solução: ordem global dos garfos"
        case .pcQuebrada: "Sem proteção: perde dados"
        case .pcCorrigida: "Mutex + variáveis de condição"
        case .lePrioLeitor: "Escritores podem passar fome"
        case .lePrioEscritor: "Escritores passam na frente"
        }
    }

    var ehProblema: Bool { [.jfDeadlock, .jfGrafo, .pcQuebrada].contains(self) }

    /// Como o algoritmo funciona.
    var comoFunciona: [String] {
        switch self {
        case .jfDeadlock: [
            "Cada filósofo (uma thread real) pega o garfo da ESQUERDA e depois o da DIREITA.",
            "Na 1ª refeição, uma barreira faz todos começarem juntos e uma pausa dá tempo de todos pegarem o garfo esquerdo. Isso só garante que o problema apareça sempre.",
            "Cada um fica segurando um garfo e esperando o do vizinho. Uma thread monitor vê que ninguém avançou em 4 s, acusa DEADLOCK e encerra o programa.",
        ]
        case .jfGrafo: [
            "Mesmo erro (esquerda e depois direita) e o mesmo empurrão inicial para o ciclo se formar.",
            "Cada filósofo anota qual garfo está esperando, e o programa sabe quem segura cada garfo.",
            "Uma thread detectora monta o grafo de espera (A → B: A espera um garfo que está com B). Se achar um ciclo, é prova de deadlock: imprime a cadeia e encerra.",
        ]
        case .jfGarcom: [
            "Antes de pegar garfos, o filósofo pede permissão a um garçom (sem_wait).",
            "O garçom é um semáforo com 4 vagas: no máximo 4 dos 5 filósofos tentam comer ao mesmo tempo.",
            "Com 5 garfos e no máximo 4 pessoas, sempre sobra alguém que consegue os dois garfos.",
        ]
        case .jfOrdenacao: [
            "Os garfos são numerados de 0 a 4. Cada filósofo pega primeiro o de MENOR número.",
            "O F4 pega o garfo 0 antes do 4, ao contrário dos outros.",
            "Com uma ordem global, é impossível formar um ciclo de espera.",
        ]
        case .pcQuebrada: [
            "Produtores e consumidores mexem no buffer e no count sem nenhum mutex.",
            "count++ parece uma instrução só, mas são 3: ler, somar e escrever.",
            "Se duas threads se intercalam nesses 3 passos, uma atualização sobrescreve a outra.",
        ]
        case .pcCorrigida: [
            "O mutex garante que só uma thread mexe no buffer por vez.",
            "Se o buffer está cheio, o produtor dorme em not_full; se está vazio, o consumidor dorme em not_empty.",
            "pthread_cond_wait solta o mutex enquanto dorme e o readquire ao acordar. Por isso fica dentro de um while.",
        ]
        case .lePrioLeitor: [
            "O primeiro leitor a entrar trava wrt, bloqueando os escritores.",
            "Os leitores seguintes entram direto, só incrementando read_count.",
            "O último leitor a sair libera wrt. O escritor precisa de wrt para escrever sozinho.",
        ]
        case .lePrioEscritor: [
            "Um semáforo extra, read_try, controla a entrada de leitores.",
            "Quando chega o primeiro escritor, ele trava read_try e nenhum leitor NOVO entra.",
            "Os leitores que já estão dentro terminam, e então o escritor entra.",
        ]
        }
    }

    /// O que deve acontecer ao executar: o resultado esperado.
    var resultadoEsperado: String {
        switch self {
        case .jfDeadlock: "Deve TRAVAR: os 5 filósofos ficam bloqueados (vermelho), cada um com um garfo, e aparece o ciclo F0 → F1 → F2 → F3 → F4 → F0. Depois de uns 4 s o programa C imprime \"DEADLOCK DETECTADO\" e é encerrado."
        case .jfGrafo: "Deve TRAVAR, e o programa C prova isso sem esperar tempo nenhum: imprime \"Filósofo 0 espera pelo garfo que Filósofo 1 segura…\" até a cadeia voltar ao Filósofo 0."
        case .jfGarcom: "Nunca deve travar. Cada filósofo come 5 vezes, e no máximo 4 estão \"tentando\" ao mesmo tempo."
        case .jfOrdenacao: "Nunca deve travar. Cada filósofo come 5 vezes, e o ciclo de espera nunca se fecha."
        case .pcQuebrada: "Deve dar ERRADO: os totais saem diferentes de 80 000, count final não é 0, e os números mudam cada vez que você roda. A tela anima só os primeiros 400 eventos."
        case .pcCorrigida: "Deve dar CERTO: 80 000 produzidos, 80 000 consumidos, somas iguais e count final 0, em toda execução. A tela anima só os primeiros 400 eventos."
        case .lePrioLeitor: "Nunca há leitor e escritor juntos (violações = 0). Os escritores podem esperar bastante (veja o ⏳ ao lado deles)."
        case .lePrioEscritor: "Nunca há leitor e escritor juntos (violações = 0). Agora são os leitores que esperam mais quando há escritores."
        }
    }

    /// Onde olhar na tela.
    var oQueObservar: [String] {
        switch problema {
        case .filosofos: [
            "Cores dos filósofos: azul pensando, laranja com fome, verde comendo, vermelho bloqueado.",
            "Garfo perto de um filósofo = está com ele. Garfo no meio = livre.",
            "Setas tracejadas = quem espera quem. Setas vermelhas grossas = ciclo (deadlock).",
            "Condições de Coffman: as 4 precisam valer para haver deadlock.",
            "Saída do programa C (painel lateral): a mensagem do monitor ou do detector aparece em vermelho.",
        ]
        case .produtorConsumidor: [
            "Buffer: as caixas verdes têm itens. in ↓ é onde o próximo item entra, out ↑ é de onde o próximo sai.",
            "count deve ser sempre igual às posições ocupadas. Se ficar vermelho, houve race condition.",
            "Saída do programa C (painel lateral): os totais finais. É ali que a race condition aparece.",
        ]
        case .leitoresEscritores: [
            "Caixa do dado: azul = leitores lendo, roxo = escritor escrevendo.",
            "Fila de espera: quem está bloqueado agora.",
            "⏳ na lista de threads: por quantos eventos cada uma ficou bloqueada (mostra a inanição).",
        ]
        }
    }
}

enum Ajuda {
    static let controles: [(icone: String, texto: String)] = [
        ("terminal.fill", "Rodar programa C: compila (make) e roda o binário com threads reais (⌘↩)"),
        ("play.fill", "Reproduzir/Pausar: mostra sozinho o que as threads fizeram (espaço)"),
        ("backward.frame.fill", "Voltar: um evento para trás (←)"),
        ("forward.frame.fill", "Avançar: um evento para frente (→)"),
        ("backward.end.fill", "Início: volta ao começo da execução"),
        ("forward.end.fill", "Fim: pula para o resultado final"),
    ]
}
