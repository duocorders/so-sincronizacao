import SwiftUI

// MARK: - Catálogo de algoritmos (barra lateral)

enum Problema: String, CaseIterable, Identifiable {
    case filosofos = "Jantar dos Filósofos"
    case produtorConsumidor = "Produtor-Consumidor"
    case leitoresEscritores = "Leitores-Escritores"
    var id: String { rawValue }

    var versoes: [Versao] { Versao.allCases.filter { $0.problema == self } }
}

enum Versao: String, CaseIterable, Identifiable, Hashable {
    case jfDeadlock = "Deadlock"
    case jfGrafo = "Grafo (detecção)"
    case jfGarcom = "Garçom"
    case jfOrdenacao = "Ordenação de recursos"
    case pcQuebrada = "Quebrada"
    case pcCorrigida = "Corrigida"
    case lePrioLeitor = "Prioridade leitor"
    case lePrioEscritor = "Prioridade escritor"
    var id: String { rawValue }

    var problema: Problema {
        switch self {
        case .jfDeadlock, .jfGrafo, .jfGarcom, .jfOrdenacao: .filosofos
        case .pcQuebrada, .pcCorrigida: .produtorConsumidor
        case .lePrioLeitor, .lePrioEscritor: .leitoresEscritores
        }
    }

    var icone: String {
        switch self {
        case .jfDeadlock: "lock.trianglebadge.exclamationmark"
        case .jfGrafo: "point.3.connected.trianglepath.dotted"
        case .jfGarcom: "person.badge.key"
        case .jfOrdenacao: "list.number"
        case .pcQuebrada: "exclamationmark.triangle"
        case .pcCorrigida: "checkmark.shield"
        case .lePrioLeitor: "book"
        case .lePrioEscritor: "pencil"
        }
    }

    var arquivoC: String {
        switch self {
        case .jfDeadlock: "jantar_filosofos/versao_deadlock.c"
        case .jfGrafo: "jantar_filosofos/versao_deadlock_grafo.c"
        case .jfGarcom: "jantar_filosofos/versao_garcom.c"
        case .jfOrdenacao: "jantar_filosofos/versao_ordenacao_recursos.c"
        case .pcQuebrada: "produtor_consumidor/versao_quebrada.c"
        case .pcCorrigida: "produtor_consumidor/versao_corrigida.c"
        case .lePrioLeitor: "leitores_escritores/prioridade_leitor.c"
        case .lePrioEscritor: "leitores_escritores/prioridade_escritor.c"
        }
    }

    var resumo: String {
        switch self {
        case .jfDeadlock: "Todos pegam o garfo esquerdo e depois o direito. Uma barreira força a intercalação ruim: o deadlock acontece sempre."
        case .jfGrafo: "Mesma estratégia, sem barreira. O escalonador decide; o grafo de espera prova o deadlock quando surge um ciclo. Troque a semente."
        case .jfGarcom: "Um garçom (semáforo com N−1 vagas) impede que os 5 se sentem juntos: a espera circular nunca se fecha."
        case .jfOrdenacao: "Cada um pega primeiro o garfo de menor número. A ordem global de recursos impede o ciclo."
        case .pcQuebrada: "Sem mutex: count++ e count-- são ler/somar/escrever e se intercalam. Atualizações se perdem."
        case .pcCorrigida: "Mutex protege o buffer; variáveis de condição fazem produtor/consumidor dormirem quando cheio/vazio."
        case .lePrioLeitor: "Primeiro leitor bloqueia escritores, último libera. Leitores contínuos podem causar inanição de escritores."
        case .lePrioEscritor: "read_try barra novos leitores assim que um escritor chega. Escritores passam na frente."
        }
    }

    /// Qual condição de Coffman a versão quebra (índice), se alguma.
    var coffmanQuebrada: Int? {
        switch self {
        case .jfGarcom, .jfOrdenacao: 3
        default: nil
        }
    }
}

// MARK: - Simulação observável

/// Lista de passos que a tela anima. Vem do motor simulado (com semente)
/// ou do trace de uma execução real do binário C.
@Observable
final class Simulacao {
    let versao: Versao
    private let cenario: Cenario?
    private(set) var passos: [Snapshot] = []
    var semente: UInt64
    var indice = 0
    var tocando = false
    var velocidade: Double = 2.0

    /// Simulação determinística em Swift.
    init(versao: Versao, semente: UInt64 = 1) {
        self.versao = versao
        self.semente = semente
        self.cenario = Cenarios.criar(versao)
        gerar()
    }

    /// Replay de uma execução real (passos vindos do trace do programa C).
    init(versao: Versao, passos: [Snapshot]) {
        self.versao = versao
        self.semente = 0
        self.cenario = nil
        self.passos = passos
    }

    var ehReal: Bool { cenario == nil }
    var atual: Snapshot { passos[indice] }
    var noFim: Bool { indice == passos.count - 1 }
    var ultimo: Snapshot { passos[passos.count - 1] }

    func gerar() {
        guard let cenario else { return }
        passos = Executor.executar(cenario, semente: semente)
        indice = 0
        tocando = false
    }

    func carregar(_ novos: [Snapshot], tocar: Bool) {
        passos = novos
        indice = 0
        tocando = tocar && novos.count > 1
    }

    func novaSemente() {
        semente = UInt64.random(in: 1...99_999)
        gerar()
    }

    func avancar() { if !noFim { indice += 1 } else { tocando = false } }
    func voltar() { if indice > 0 { indice -= 1 } }
    func reiniciar() { indice = 0; tocando = false }
    func irParaFim() { indice = passos.count - 1; tocando = false }

    func status(_ t: Int) -> String { atual.statusThreads.indices.contains(t) ? atual.statusThreads[t] : "" }
    func bloqueada(_ t: Int) -> Bool { atual.bloqueadas.contains(t) }
}
