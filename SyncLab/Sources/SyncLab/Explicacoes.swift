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
            "Cada filósofo pega o garfo da ESQUERDA e depois o da DIREITA.",
            "Uma barreira faz todos pegarem o garfo esquerdo antes de qualquer um tentar o direito.",
            "Assim cada um segura um garfo e espera o do vizinho, que nunca será solto.",
        ]
        case .jfGrafo: [
            "Mesma estratégia (esquerda e depois direita), mas sem barreira: o escalonador decide a ordem.",
            "Montamos um grafo de espera: a seta A → B significa que A espera um garfo que está com B.",
            "Se as setas formam um ciclo, temos a prova de que há deadlock.",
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
        case .jfDeadlock: "Deve TRAVAR: os 5 filósofos ficam bloqueados (vermelho) e aparece o ciclo F0 → F1 → F2 → F3 → F4 → F0."
        case .jfGrafo: "Depende da semente: às vezes todos comem, às vezes surge um ciclo e o programa trava. Clique em \"Nova execução\" até ver os dois casos."
        case .jfGarcom: "Nunca deve travar. Todos terminam as refeições, e no máximo 4 filósofos estão \"tentando\" ao mesmo tempo."
        case .jfOrdenacao: "Nunca deve travar. Todos terminam as refeições, e o ciclo de espera nunca se fecha."
        case .pcQuebrada: "Deve dar ERRADO: em muitas sementes aparecem \"atualizações perdidas\" e count fica diferente das posições ocupadas, às vezes até travando."
        case .pcCorrigida: "Deve dar CERTO: todos os itens produzidos são consumidos e count termina em 0, em qualquer semente."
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
        ]
        case .produtorConsumidor: [
            "Buffer: as caixas verdes têm itens. in ↓ é onde o próximo item entra, out ↑ é de onde o próximo sai.",
            "count deve ser sempre igual às posições ocupadas. Se ficar vermelho, houve race condition.",
            "Na lista de threads, reg=… mostra o valor que a thread leu para o registrador e ainda vai escrever.",
        ]
        case .leitoresEscritores: [
            "Caixa do dado: azul = leitores lendo, roxo = escritor escrevendo.",
            "Fila de espera: quem está bloqueado agora.",
            "⏳ na lista de threads: por quantos passos cada uma ficou bloqueada (mostra a inanição).",
        ]
        }
    }
}

enum Ajuda {
    static let controles: [(icone: String, texto: String)] = [
        ("backward.end.fill", "Reiniciar: volta ao passo 0, estado inicial"),
        ("backward.frame.fill", "Voltar: desfaz o último passo (←)"),
        ("play.fill", "Executar/Pausar: avança sozinho na velocidade escolhida (espaço)"),
        ("forward.frame.fill", "Avançar: executa UMA instrução atômica de UMA thread (→)"),
        ("forward.end.fill", "Fim: pula para o resultado final"),
        ("shuffle", "Nova execução: sorteia outra semente = outra ordem de escalonamento"),
        ("terminal.fill", "Rodar programa C (modo Execução real): roda o binário com threads reais (⌘↩)"),
    ]
}
