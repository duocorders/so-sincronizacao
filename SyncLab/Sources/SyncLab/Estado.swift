import Foundation

// Estado observado de uma execução REAL do programa C.
// O app não simula nada: ele lê os eventos "@@ ..." que as threads reais imprimem
// (include/trace.h) e, a cada evento, guarda uma "foto" (Snapshot) do estado.
// A tela só reproduz essas fotos, na ordem em que as threads fizeram as coisas.

struct ThreadState: Identifiable {
    var id: Int
    var nome: String
    var papel: String              // "filosofo", "produtor", "leitor"...
    var regs: [String: Int] = [:]  // contadores por thread (ex.: refeições)
    var cvEspera: Int? = nil       // variável de condição em que está dormindo
    var fase = "inicio"
    var terminou = false
    var passosBloqueado = 0
}

struct World {
    var sems: [Int]
    var semNomes: [String]
    var semBinario: [Bool]
    var semDono: [Int?]
    var cvNomes: [String] = []
    var cvFilas: [[Int]] = []
    var vars: [String: Int] = [:]
    var arrays: [String: [Int]] = [:]
    var threads: [ThreadState] = []

    init(semaforos: [(nome: String, valor: Int, binario: Bool)], condicoes: [String] = []) {
        sems = semaforos.map(\.valor)
        semNomes = semaforos.map(\.nome)
        semBinario = semaforos.map(\.binario)
        semDono = Array(repeating: nil, count: semaforos.count)
        cvNomes = condicoes
        cvFilas = Array(repeating: [], count: condicoes.count)
    }

    subscript(v: String) -> Int {
        get { vars[v, default: 0] }
        set { vars[v] = newValue }
    }
}

/// Aresta do grafo de espera: a thread `de` espera um recurso que está com `para`.
struct Aresta: Hashable { var de: Int; var para: Int }

struct Snapshot {
    var world: World
    var ator: Int?
    var texto: String
    var linhaC: String
    var arestas: [Aresta]
    var ciclo: [Int]
    var travado: Bool      // o programa C acusou deadlock e foi encerrado
    var concluido: Bool    // todas as threads terminaram
    var statusThreads: [String] = []
    var bloqueadas: Set<Int> = []

    var deadlock: Bool { travado && !ciclo.isEmpty }
}

enum GrafoEspera {
    /// Procura um ciclo no grafo de espera. Cada thread espera no máximo um
    /// recurso, então basta seguir as setas a partir de cada nó.
    static func encontrarCiclo(_ arestas: [Aresta]) -> [Int] {
        let prox = Dictionary(arestas.map { ($0.de, $0.para) }, uniquingKeysWith: { a, _ in a })
        for inicio in prox.keys.sorted() {
            var caminho: [Int] = []
            var atual = inicio
            while let n = prox[atual] {
                if let i = caminho.firstIndex(of: atual) { return Array(caminho[i...]) }
                caminho.append(atual)
                atual = n
            }
        }
        return []
    }
}
