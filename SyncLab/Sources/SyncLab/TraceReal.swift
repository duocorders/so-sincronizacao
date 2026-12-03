import Foundation

/// Converte os eventos "@@ ..." emitidos pelos programas C (include/trace.h)
/// em `Snapshot`s (uma foto do estado por evento) que a tela anima.
struct TraceReal {
    let versao: Versao
    private var w: World
    private var indicePorNome: [String: Int] = [:]
    private var esperandoGarfo: [Int: Int] = [:]   // thread -> garfo que tenta pegar
    private var esperandoGarcom: Set<Int> = []
    private var aguardando: Set<Int> = []          // LE: pediu acesso e ainda não entrou
    private(set) var passos: [Snapshot] = []

    init(versao: Versao) {
        self.versao = versao
        var nomes: [String]
        switch versao.problema {
        case .filosofos:
            var sems = (0..<ProgramaC.numFilosofos).map { (nome: "garfo[\($0)]", valor: 1, binario: true) }
            sems.append((nome: "garcom", valor: ProgramaC.numFilosofos - 1, binario: false))
            w = World(semaforos: sems)
            nomes = (0..<ProgramaC.numFilosofos).map { "F\($0)" }
        case .produtorConsumidor:
            w = World(semaforos: [(nome: "mutex", valor: 1, binario: true)], condicoes: ["not_full", "not_empty"])
            w.arrays["buffer"] = Array(repeating: 0, count: ProgramaC.tamanhoBuffer)
            w["esperado"] = 80_000
            nomes = (1...4).map { "P\($0)" } + (1...4).map { "C\($0)" }
        case .leitoresEscritores:
            w = World(semaforos: [])
            nomes = (1...6).map { "L\($0)" } + (1...3).map { "E\($0)" }
        }
        for (i, n) in nomes.enumerated() {
            let papel: String = switch n.first {
            case "F": "filosofo"
            case "P": "produtor"
            case "C": "consumidor"
            case "L": "leitor"
            default: "escritor"
            }
            w.threads.append(ThreadState(id: i, nome: n, papel: papel, fase: papel == "filosofo" ? "pensando" : "fora"))
            indicePorNome[n] = i
        }
        registrar(ator: nil, texto: "Programa C iniciado: \(nomes.count) threads reais (pthreads).", c: "./bin/\(versao.binario)")
    }

    // MARK: - Entrada

    mutating func processar(linha: String) {
        let p = linha.split(separator: " ").map(String.init)
        guard let ev = p.first, p.count >= 2, let t = indicePorNome[p[1]] else { return }
        let nome = p[1]
        let n = p.dropFirst(2).compactMap { Int($0) }

        switch ev {
        // Filósofos
        case "PENSA":
            w.threads[t].fase = "pensando"
            registrar(ator: t, texto: "\(nome) pensa.", c: "pensar();")
        case "FOME":
            w.threads[t].fase = "comFome"
            registrar(ator: t, texto: "\(nome) fica com fome.", c: "/* fica com fome */")
        case "ESPERA" where n.count == 1:
            esperandoGarfo[t] = n[0]
            let dono = w.semDono[n[0]]
            let txt = dono.map { "\(nome) tenta o garfo \(n[0]), que está com \(w.threads[$0].nome): BLOQUEIA." }
                ?? "\(nome) tenta pegar o garfo \(n[0])."
            registrar(ator: t, texto: txt, c: "pthread_mutex_lock(&garfo[\(n[0])]);")
        case "PEGA" where n.count == 1:
            esperandoGarfo[t] = nil
            w.semDono[n[0]] = t
            w.sems[n[0]] = 0
            registrar(ator: t, texto: "\(nome) pega o garfo \(n[0]).", c: "pthread_mutex_lock(&garfo[\(n[0])]);")
        case "SOLTA" where n.count == 1:
            w.semDono[n[0]] = nil
            w.sems[n[0]] = 1
            registrar(ator: t, texto: "\(nome) devolve o garfo \(n[0]).", c: "pthread_mutex_unlock(&garfo[\(n[0])]);")
        case "COME":
            w.threads[t].fase = "comendo"
            w.threads[t].regs["refeicoes", default: 0] += 1
            w["refeicoes"] += 1
            registrar(ator: t, texto: "\(nome) come (refeição \(w.threads[t].regs["refeicoes"]!)).", c: "comer();")
        case "GARCOM_ESPERA":
            esperandoGarcom.insert(t)
            registrar(ator: t, texto: "\(nome) pede permissão ao garçom (vagas: \(w.sems[ProgramaC.indiceGarcom])).", c: "sem_wait(&garcom);")
        case "GARCOM_ENTRA":
            esperandoGarcom.remove(t)
            w.sems[ProgramaC.indiceGarcom] -= 1
            registrar(ator: t, texto: "Garçom deixa \(nome) tentar comer.", c: "sem_wait(&garcom);")
        case "GARCOM_SAI":
            w.sems[ProgramaC.indiceGarcom] += 1
            registrar(ator: t, texto: "\(nome) libera a vaga do garçom.", c: "sem_post(&garcom);")

        // Produtor-Consumidor
        case "PUT" where n.count == 3:
            w.arrays["buffer"]![n[0]] = n[1]
            w["in"] = (n[0] + 1) % ProgramaC.tamanhoBuffer
            w["produzidos"] += 1
            w.threads[t].fase = "produzindo"
            atualizarCount(n[2])
            registrar(ator: t, texto: "\(nome) coloca o item \(n[1]) em buffer[\(n[0])] → count = \(n[2]).",
                      c: "buffer[in] = item; in = (in + 1) % BUFFER_SIZE; count++;")
        case "GET" where n.count == 3:
            w.arrays["buffer"]![n[0]] = 0
            w["out"] = (n[0] + 1) % ProgramaC.tamanhoBuffer
            w["consumidos"] += 1
            w.threads[t].fase = "consumindo"
            atualizarCount(n[2])
            registrar(ator: t, texto: "\(nome) retira o item \(n[1]) de buffer[\(n[0])] → count = \(n[2]).",
                      c: "item = buffer[out]; out = (out + 1) % BUFFER_SIZE; count--;")
        case "DORME":
            let cv = p.count > 2 && p[2] == "not_empty" ? 1 : 0
            w.cvFilas[cv].append(t)
            w.threads[t].cvEspera = cv
            registrar(ator: t, texto: "\(nome) dorme em \(w.cvNomes[cv]) (buffer \(cv == 0 ? "cheio" : "vazio")).",
                      c: "pthread_cond_wait(&\(w.cvNomes[cv]), &mutex);")
        case "ACORDA":
            if let cv = w.threads[t].cvEspera { w.cvFilas[cv].removeAll { $0 == t } }
            w.threads[t].cvEspera = nil
            registrar(ator: t, texto: "\(nome) acorda e readquire o mutex.", c: "pthread_cond_wait(...) retorna")

        // Leitores-Escritores
        case "QUER":
            aguardando.insert(t)
            w.threads[t].fase = "quer"
            registrar(ator: t, texto: "\(nome) quer acessar o dado.", c: w.threads[t].papel == "leitor" ? "sem_wait(...);  // entrada do leitor" : "sem_wait(&wrt);")
        case "LE":
            aguardando.remove(t)
            w.threads[t].fase = "lendo"
            w["lendo"] += 1
            w["read_count"] = w["lendo"]
            if w["escrevendo"] > 0 { w["violacoes"] += 1 }
            registrar(ator: t, texto: "\(nome) começa a ler (leitores dentro: \(w["lendo"])).", c: "ler(dado);")
        case "ESCREVE":
            aguardando.remove(t)
            w.threads[t].fase = "escrevendo"
            w["escrevendo"] += 1
            if w["lendo"] > 0 || w["escrevendo"] > 1 { w["violacoes"] += 1 }
            registrar(ator: t, texto: "\(nome) escreve (acesso exclusivo).", c: "dado_compartilhado += 1;")
        case "SAI":
            if w.threads[t].fase == "lendo" { w["lendo"] -= 1; w["read_count"] = w["lendo"] }
            if w.threads[t].fase == "escrevendo" { w["escrevendo"] -= 1; w["escritas"] += 1 }
            w.threads[t].fase = "fora"
            registrar(ator: t, texto: "\(nome) sai do dado.", c: w.threads[t].papel == "leitor" ? "read_count--;" : "sem_post(&wrt);")

        case "FIM":
            w.threads[t].terminou = true
            w.threads[t].fase = "fim"
            registrar(ator: t, texto: "\(nome) terminou.", c: "return NULL;")
        default:
            break
        }
    }

    /// Chamado quando o programa termina; `deadlock` vem da própria saída do C.
    /// Só conta como concluído se saiu com código 0: parado pelo usuário, falha ao
    /// abrir ou erro no meio não provam que deu tudo certo.
    mutating func finalizar(deadlock: Bool, codigo: Int32) {
        let concluido = !deadlock && codigo == 0
        let ultimo = passos.last
        var s = ultimo ?? snapshot(ator: nil, texto: "", c: "")
        s.texto = deadlock ? "O programa C detectou DEADLOCK e encerrou."
            : concluido ? "Programa C terminou: código 0"
            : "O programa C não chegou ao fim (código \(codigo))."
        s.linhaC = ""
        s.ator = nil
        s.travado = deadlock
        s.concluido = concluido
        passos.append(s)
    }

    // MARK: - Interno

    private mutating func atualizarCount(_ reportado: Int) {
        let esperado = w["produzidos"] - w["consumidos"]
        if reportado != esperado && reportado != w["count"] { w["perdidas"] += 1 }
        w["count"] = reportado
    }

    private mutating func registrar(ator: Int?, texto: String, c: String) {
        for i in bloqueadas() { w.threads[i].passosBloqueado += 1 }
        passos.append(snapshot(ator: ator, texto: texto, c: c))
    }

    private func bloqueadas() -> Set<Int> {
        var b = Set<Int>()
        for (t, g) in esperandoGarfo where w.semDono[g] != nil && w.semDono[g] != t { b.insert(t) }
        if !w.sems.isEmpty, versao == .jfGarcom, w.sems[ProgramaC.indiceGarcom] == 0 { b.formUnion(esperandoGarcom) }
        for th in w.threads where th.cvEspera != nil { b.insert(th.id) }
        b.formUnion(aguardando)
        return b
    }

    private func snapshot(ator: Int?, texto: String, c: String) -> Snapshot {
        var arestas: [Aresta] = []
        for (t, g) in esperandoGarfo.sorted(by: { $0.key < $1.key }) {
            if let dono = w.semDono[g], dono != t { arestas.append(Aresta(de: t, para: dono)) }
        }
        let b = bloqueadas()
        let status = w.threads.map { th -> String in
            if th.terminou { return "terminou" }
            if let cv = th.cvEspera { return "dormindo em \(w.cvNomes[cv])" }
            if let g = esperandoGarfo[th.id] {
                return b.contains(th.id) ? "bloqueado em garfo[\(g)]" : "pegando garfo[\(g)]"
            }
            if esperandoGarcom.contains(th.id) { return b.contains(th.id) ? "bloqueado no garçom" : "pedindo ao garçom" }
            if aguardando.contains(th.id) { return "aguardando acesso" }
            return th.fase == "fora" ? "fora" : th.fase
        }
        return Snapshot(world: w, ator: ator, texto: texto, linhaC: c, arestas: arestas,
                        ciclo: GrafoEspera.encontrarCiclo(arestas), travado: false,
                        concluido: w.threads.allSatisfy(\.terminou),
                        statusThreads: status, bloqueadas: b)
    }
}
