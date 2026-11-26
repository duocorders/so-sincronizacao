import Foundation

// Motor de simulação determinística.
// Cada "thread" é um programa de instruções atômicas; a cada passo um escalonador
// (aleatório, com semente) escolhe uma thread executável e roda UMA instrução.
// Isso reproduz as intercalações das pthreads reais, mas de forma controlável e reversível.

typealias Acao = (inout World, Int) -> Void
typealias Predicado = (World, Int) -> Bool
typealias Texto = (World, Int) -> String

enum Op {
    case wait(Int)                      // sem_wait / pthread_mutex_lock
    case post(Int)                      // sem_post / pthread_mutex_unlock
    case condWait(cv: Int, mutex: Int)  // pthread_cond_wait (solta o mutex e dorme)
    case signal(Int)                    // pthread_cond_signal
    case broadcast(Int)                 // pthread_cond_broadcast
    case act(Acao)                      // trecho de código comum
    case await(Predicado)               // bloqueia até o predicado valer (barreira, espera ocupada)
    case jump(String)
    case jumpIf(Predicado, String)
    case end
}

struct Instr {
    var op: Op
    var c: String
    var texto: Texto
}

struct Program {
    var instrs: [Instr] = []
    var labels: [String: Int] = [:]
}

/// Construtor de programas com rótulos (evita índices de salto escritos à mão).
final class ProgramBuilder {
    private(set) var p = Program()

    func label(_ nome: String) { p.labels[nome] = p.instrs.count }

    func add(_ op: Op, _ c: String, _ texto: @escaping Texto) { p.instrs.append(Instr(op: op, c: c, texto: texto)) }
    func add(_ op: Op, _ c: String, _ texto: String) { add(op, c) { w, t in texto.replacingOccurrences(of: "{t}", with: w.threads[t].nome) } }

    func wait(_ s: Int, _ c: String, _ texto: String) { add(.wait(s), c, texto) }
    func post(_ s: Int, _ c: String, _ texto: String) { add(.post(s), c, texto) }
    func act(_ c: String, _ texto: String, _ f: @escaping Acao) { add(.act(f), c, texto) }
    func act(_ c: String, texto: @escaping Texto, _ f: @escaping Acao) { add(.act(f), c, texto) }
    func await(_ c: String, _ texto: String, _ p: @escaping Predicado) { add(.await(p), c, texto) }
    func jump(_ l: String) { add(.jump(l), "", "") }
    func jumpIf(_ l: String, _ p: @escaping Predicado) { add(.jumpIf(p, l), "", "") }
    func end(_ texto: String = "{t} termina.") { add(.end, "return NULL;", texto) }

    /// pthread_cond_wait = soltar mutex + dormir na fila da condição + (ao acordar) readquirir o mutex.
    func condWait(cv: Int, mutex: Int, _ c: String, _ texto: String) {
        add(.condWait(cv: cv, mutex: mutex), c, texto)
        add(.wait(mutex), c, "{t} acorda e readquire o mutex.")
    }
}

struct ThreadState: Identifiable {
    var id: Int
    var nome: String
    var papel: String              // "filosofo", "produtor", "leitor"...
    var prog: Int
    var pc = 0
    var regs: [String: Int] = [:]
    var cvEspera: Int? = nil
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

struct Aresta: Hashable { var de: Int; var para: Int }

struct Snapshot {
    var world: World
    var ator: Int?
    var texto: String
    var linhaC: String
    var arestas: [Aresta]
    var ciclo: [Int]
    var travado: Bool      // nenhuma thread pode avançar e nem todas terminaram
    var concluido: Bool    // todas terminaram
    var statusThreads: [String] = []
    var bloqueadas: Set<Int> = []

    var deadlock: Bool { travado && !ciclo.isEmpty }
}

struct Cenario {
    var world: World
    var programas: [Program]
}

// MARK: - Execução

struct SplitMix64: RandomNumberGenerator {
    var state: UInt64
    mutating func next() -> UInt64 {
        state &+= 0x9E3779B97F4A7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
        z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
        return z ^ (z >> 31)
    }
}

enum Executor {
    static func executar(_ cenario: Cenario, semente: UInt64, maxPassos: Int = 5000) -> [Snapshot] {
        var w = cenario.world
        let progs = cenario.programas
        var rng = SplitMix64(state: semente)

        for t in w.threads.indices { resolverSaltos(&w, t, progs) }
        var passos = [snapshot(w, progs, ator: nil, texto: "Início: \(w.threads.count) threads criadas.", c: "pthread_create(...);")]

        for _ in 0..<maxPassos {
            let prontas = w.threads.indices.filter { executavel(w, $0, progs) }
            if prontas.isEmpty { break }
            let t = prontas.randomElement(using: &rng)!
            let instr = progs[w.threads[t].prog].instrs[w.threads[t].pc]
            let texto = instr.texto(w, t)
            executar(&w, t, instr.op, progs)
            for i in w.threads.indices where i != t && !w.threads[i].terminou && !executavel(w, i, progs) {
                w.threads[i].passosBloqueado += 1
            }
            passos.append(snapshot(w, progs, ator: t, texto: texto, c: instr.c))
            if passos.last!.travado || passos.last!.concluido { break }
        }
        return passos
    }

    static func executavel(_ w: World, _ t: Int, _ progs: [Program]) -> Bool {
        let th = w.threads[t]
        if th.terminou || th.cvEspera != nil { return false }
        switch progs[th.prog].instrs[th.pc].op {
        case .wait(let s): return w.sems[s] > 0
        case .await(let p): return p(w, t)
        default: return true
        }
    }

    private static func executar(_ w: inout World, _ t: Int, _ op: Op, _ progs: [Program]) {
        switch op {
        case .wait(let s):
            w.sems[s] -= 1
            if w.semBinario[s] { w.semDono[s] = t }
        case .post(let s):
            w.sems[s] += 1
            if w.semBinario[s] { w.semDono[s] = nil }
        case .condWait(let cv, let m):
            w.sems[m] += 1; w.semDono[m] = nil
            w.cvFilas[cv].append(t)
            w.threads[t].cvEspera = cv
        case .signal(let cv):
            if !w.cvFilas[cv].isEmpty { w.threads[w.cvFilas[cv].removeFirst()].cvEspera = nil }
        case .broadcast(let cv):
            for i in w.cvFilas[cv] { w.threads[i].cvEspera = nil }
            w.cvFilas[cv].removeAll()
        case .act(let f): f(&w, t)
        case .await, .jump, .jumpIf: break
        case .end: w.threads[t].terminou = true; w.threads[t].fase = "fim"
        }
        if !w.threads[t].terminou {
            w.threads[t].pc += 1
            resolverSaltos(&w, t, progs)
        }
    }

    // Saltos não consomem passo: são resolvidos imediatamente.
    private static func resolverSaltos(_ w: inout World, _ t: Int, _ progs: [Program]) {
        let p = progs[w.threads[t].prog]
        for _ in 0..<100 {
            switch p.instrs[w.threads[t].pc].op {
            case .jump(let l): w.threads[t].pc = p.labels[l]!
            case .jumpIf(let pred, let l):
                w.threads[t].pc = pred(w, t) ? p.labels[l]! : w.threads[t].pc + 1
            default: return
            }
        }
    }

    static func snapshot(_ w: World, _ progs: [Program], ator: Int?, texto: String, c: String) -> Snapshot {
        var arestas: [Aresta] = []
        for th in w.threads where !th.terminou {
            if case .wait(let s) = progs[th.prog].instrs[th.pc].op, w.sems[s] == 0, let dono = w.semDono[s], dono != th.id {
                arestas.append(Aresta(de: th.id, para: dono))
            }
        }
        let todasFim = w.threads.allSatisfy(\.terminou)
        let travado = !todasFim && !w.threads.indices.contains { executavel(w, $0, progs) }
        return Snapshot(world: w, ator: ator, texto: texto, linhaC: c, arestas: arestas,
                        ciclo: encontrarCiclo(arestas), travado: travado, concluido: todasFim,
                        statusThreads: w.threads.indices.map { status(w, $0, progs) },
                        bloqueadas: Set(w.threads.indices.filter { bloqueada(w, $0, progs) }))
    }

    /// Cada thread espera no máximo um recurso, então basta seguir as arestas.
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

    static func status(_ w: World, _ t: Int, _ progs: [Program]) -> String {
        let th = w.threads[t]
        if th.terminou { return "terminou" }
        if let cv = th.cvEspera { return "dormindo em \(w.cvNomes[cv])" }
        switch progs[th.prog].instrs[th.pc].op {
        case .wait(let s) where w.sems[s] == 0: return "bloqueado em \(w.semNomes[s])"
        case .await(let p) where !p(w, t): return "esperando"
        default: return "pronta"
        }
    }

    static func bloqueada(_ w: World, _ t: Int, _ progs: [Program]) -> Bool {
        !w.threads[t].terminou && !executavel(w, t, progs)
    }
}
