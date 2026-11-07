import Foundation

// Tradução de cada versão em C para programas do motor.
// Os números são menores que no C (para caber na tela), mas a lógica é a mesma.

enum Cenarios {
    static func criar(_ v: Versao) -> Cenario {
        switch v {
        case .jfDeadlock: filosofos(.deadlock)
        case .jfGrafo: filosofos(.grafo)
        case .jfGarcom: filosofos(.garcom)
        case .jfOrdenacao: filosofos(.ordenacao)
        case .pcQuebrada: produtorConsumidor(corrigida: false)
        case .pcCorrigida: produtorConsumidor(corrigida: true)
        case .lePrioLeitor: leitoresPrioridadeLeitor()
        case .lePrioEscritor: leitoresPrioridadeEscritor()
        }
    }

    // MARK: - Jantar dos Filósofos

    static let numFilosofos = 5
    static let garcomSem = 5

    enum ModoJF { case deadlock, grafo, garcom, ordenacao }

    static func filosofos(_ modo: ModoJF) -> Cenario {
        let n = numFilosofos
        let refeicoes = modo == .grafo ? 6 : 3
        var sems = (0..<n).map { (nome: "garfo[\($0)]", valor: 1, binario: true) }
        sems.append((nome: "garcom", valor: n - 1, binario: false))
        var w = World(semaforos: sems)

        var programas: [Program] = []
        for i in 0..<n {
            let esq = i, dir = (i + 1) % n
            let (primeiro, segundo) = modo == .ordenacao ? (min(esq, dir), max(esq, dir)) : (esq, dir)
            let b = ProgramBuilder()
            b.label("loop")
            b.jumpIf("fim") { w, t in w.threads[t].regs["refeicoes", default: 0] >= refeicoes }
            b.act("pensar();", "{t} pensa.") { w, t in w.threads[t].fase = "pensando" }
            b.act("/* fica com fome */", "{t} fica com fome.") { w, t in w.threads[t].fase = "comFome" }
            if modo == .garcom {
                b.wait(garcomSem, "sem_wait(&garcom);", "{t} pede permissão ao garçom (no máx. \(n - 1) à mesa).")
            }
            let lado1 = primeiro == esq ? "esquerdo" : "direito"
            let lado2 = segundo == esq ? "esquerdo" : "direito"
            b.wait(primeiro, "pthread_mutex_lock(&garfo[\(primeiro)]);", "{t} pega o garfo \(lado1) (\(primeiro)).")
            if modo == .deadlock {
                b.act("pthread_barrier_wait(&barreira);", "{t} chega na barreira.") { w, _ in w["barreira"] += 1 }
                b.await("pthread_barrier_wait(&barreira);", "Barreira liberada para {t}.") { w, _ in w["barreira"] >= n }
            }
            b.wait(segundo, "pthread_mutex_lock(&garfo[\(segundo)]);", "{t} pega o garfo \(lado2) (\(segundo)).")
            b.act("comer();", "{t} come.") { w, t in
                w.threads[t].fase = "comendo"
                w.threads[t].regs["refeicoes", default: 0] += 1
                w["refeicoes"] += 1
            }
            b.post(segundo, "pthread_mutex_unlock(&garfo[\(segundo)]);", "{t} devolve o garfo \(segundo).")
            b.post(primeiro, "pthread_mutex_unlock(&garfo[\(primeiro)]);", "{t} devolve o garfo \(primeiro).")
            if modo == .garcom {
                b.post(garcomSem, "sem_post(&garcom);", "{t} libera a vaga do garçom.")
            }
            b.jump("loop")
            b.label("fim")
            b.end("{t} terminou suas \(refeicoes) refeições.")
            programas.append(b.p)
            w.threads.append(ThreadState(id: i, nome: "F\(i)", papel: "filosofo", prog: i))
        }
        return Cenario(world: w, programas: programas)
    }

    // MARK: - Produtor-Consumidor

    static let bufferSize = 5
    static let numProdutores = 2, numConsumidores = 2, itensPorProdutor = 4

    static func produtorConsumidor(corrigida: Bool) -> Cenario {
        let S = bufferSize
        var w = World(semaforos: [(nome: "mutex", valor: 1, binario: true)],
                      condicoes: ["not_full", "not_empty"])
        w.arrays["buffer"] = Array(repeating: 0, count: S)
        w["esperado"] = numProdutores * itensPorProdutor
        let mutex = 0, notFull = 0, notEmpty = 1
        var programas: [Program] = []

        // Produtor
        do {
            let b = ProgramBuilder()
            b.label("loop")
            b.jumpIf("fim") { w, t in w.threads[t].regs["n", default: 0] >= itensPorProdutor }
            b.act("item = produzir();", texto: { w, t in
                "\(w.threads[t].nome) produz o item \(itemID(w, t))."
            }) { w, t in w.threads[t].regs["item"] = itemID(w, t); w.threads[t].fase = "produzindo" }
            if corrigida {
                b.wait(mutex, "pthread_mutex_lock(&mutex);", "{t} trava o mutex.")
                b.label("check")
                b.jumpIf("put") { w, _ in w["count"] < S }
                b.condWait(cv: notFull, mutex: mutex, "while (count == BUFFER_SIZE) pthread_cond_wait(&not_full, &mutex);",
                           "Buffer cheio: {t} solta o mutex e dorme em not_full.")
                b.jump("check")
                b.label("put")
                b.act("buffer[in] = item; in = (in+1) % N; count++;", texto: { w, t in
                    "\(w.threads[t].nome) coloca o item \(w.threads[t].regs["item"]!) na posição \(w["in"])."
                }) { w, t in
                    w.arrays["buffer"]![w["in"]] = w.threads[t].regs["item"]!
                    w["in"] = (w["in"] + 1) % S
                    w["count"] += 1
                    w["produzidos"] += 1
                    w.threads[t].regs["n", default: 0] += 1
                }
                b.add(.signal(notEmpty), "pthread_cond_signal(&not_empty);", "{t} acorda um consumidor (not_empty).")
                b.post(mutex, "pthread_mutex_unlock(&mutex);", "{t} solta o mutex.")
            } else {
                b.await("while (count == BUFFER_SIZE) ;", "{t} vê espaço no buffer.") { w, _ in w["count"] < S }
                b.act("buffer[in] = item;", texto: { w, t in
                    "\(w.threads[t].nome) escreve o item \(w.threads[t].regs["item"]!) em buffer[\(w["in"])]."
                }) { w, t in
                    w.threads[t].regs["pos"] = w["in"]
                    w.arrays["buffer"]![w["in"]] = w.threads[t].regs["item"]!
                }
                b.act("in = (in + 1) % BUFFER_SIZE;", "{t} avança in.") { w, _ in w["in"] = (w["in"] + 1) % S }
                incrementoNaoAtomico(b, delta: +1)
                b.act("/* fim do put */", "{t} terminou de produzir este item.") { w, t in
                    w["produzidos"] += 1
                    w.threads[t].regs["n", default: 0] += 1
                }
            }
            b.jump("loop")
            b.label("fim")
            b.end()
            programas.append(b.p)
        }
        // Consumidor
        do {
            let b = ProgramBuilder()
            b.label("loop")
            b.jumpIf("fim") { w, t in w.threads[t].regs["n", default: 0] >= itensPorProdutor }
            if corrigida {
                b.wait(mutex, "pthread_mutex_lock(&mutex);", "{t} trava o mutex.")
                b.label("check")
                b.jumpIf("get") { w, _ in w["count"] > 0 }
                b.condWait(cv: notEmpty, mutex: mutex, "while (count == 0) pthread_cond_wait(&not_empty, &mutex);",
                           "Buffer vazio: {t} solta o mutex e dorme em not_empty.")
                b.jump("check")
                b.label("get")
                b.act("item = buffer[out]; out = (out+1) % N; count--;", texto: { w, t in
                    "\(w.threads[t].nome) retira o item \(w.arrays["buffer"]![w["out"]]) da posição \(w["out"])."
                }) { w, t in
                    w.threads[t].regs["item"] = w.arrays["buffer"]![w["out"]]
                    w.arrays["buffer"]![w["out"]] = 0
                    w["out"] = (w["out"] + 1) % S
                    w["count"] -= 1
                    w["consumidos"] += 1
                    w.threads[t].regs["n", default: 0] += 1
                    w.threads[t].fase = "consumindo"
                }
                b.add(.signal(notFull), "pthread_cond_signal(&not_full);", "{t} acorda um produtor (not_full).")
                b.post(mutex, "pthread_mutex_unlock(&mutex);", "{t} solta o mutex.")
            } else {
                b.await("while (count == 0) ;", "{t} vê item no buffer.") { w, _ in w["count"] > 0 }
                b.act("item = buffer[out];", texto: { w, t in
                    "\(w.threads[t].nome) lê buffer[\(w["out"])] = \(w.arrays["buffer"]![w["out"]])."
                }) { w, t in
                    w.threads[t].regs["item"] = w.arrays["buffer"]![w["out"]]
                    w.threads[t].regs["pos"] = w["out"]
                    w.arrays["buffer"]![w["out"]] = 0
                }
                b.act("out = (out + 1) % BUFFER_SIZE;", "{t} avança out.") { w, _ in w["out"] = (w["out"] + 1) % S }
                incrementoNaoAtomico(b, delta: -1)
                b.act("consumir(item);", "{t} consome o item.") { w, t in
                    w["consumidos"] += 1
                    w.threads[t].regs["n", default: 0] += 1
                }
            }
            b.jump("loop")
            b.label("fim")
            b.end()
            programas.append(b.p)
        }

        var id = 0
        for i in 0..<numProdutores {
            w.threads.append(ThreadState(id: id, nome: "P\(i)", papel: "produtor", prog: 0, regs: ["idx": i])); id += 1
        }
        for i in 0..<numConsumidores {
            w.threads.append(ThreadState(id: id, nome: "C\(i)", papel: "consumidor", prog: 1, regs: ["idx": i])); id += 1
        }
        return Cenario(world: w, programas: programas)
    }

    private static func itemID(_ w: World, _ t: Int) -> Int {
        (w.threads[t].regs["idx"]! + 1) * 10 + w.threads[t].regs["n", default: 0] + 1
    }

    /// count++ / count-- desmontado em ler → somar → escrever (a raiz da race condition).
    private static func incrementoNaoAtomico(_ b: ProgramBuilder, delta: Int) {
        let op = delta > 0 ? "count++" : "count--"
        b.act("\(op);  // 1/3: reg = count", texto: { w, t in "\(w.threads[t].nome) lê count = \(w["count"]) para um registrador." }) { w, t in
            w.threads[t].regs["reg"] = w["count"]
        }
        b.act("\(op);  // 2/3: reg = reg \(delta > 0 ? "+" : "-") 1", texto: { w, t in
            "\(w.threads[t].nome) calcula \(w.threads[t].regs["reg"]!) \(delta > 0 ? "+" : "-") 1 no registrador."
        }) { w, t in w.threads[t].regs["reg"]! += delta }
        b.act("\(op);  // 3/3: count = reg", texto: { w, t in
            let novo = w.threads[t].regs["reg"]!
            let esperado = w["count"] + delta
            let perda = novo != esperado ? " ⚠️ count já era \(w["count"]): uma atualização foi PERDIDA." : ""
            return "\(w.threads[t].nome) escreve count = \(novo).\(perda)"
        }) { w, t in
            if w.threads[t].regs["reg"]! != w["count"] + delta { w["perdidas"] += 1 }
            w["count"] = w.threads[t].regs["reg"]!
            w.threads[t].regs["reg"] = nil
        }
    }

    // MARK: - Leitores-Escritores

    static let numLeitores = 4, numEscritores = 2, rodadas = 2

    private static func entrarLendo(_ b: ProgramBuilder) {
        b.act("ler(dado);", texto: { w, t in "\(w.threads[t].nome) começa a ler (leitores dentro: \(w["lendo"] + 1))." }) { w, t in
            w["lendo"] += 1; w.threads[t].fase = "lendo"
            if w["escrevendo"] > 0 { w["violacoes"] += 1 }
        }
        b.act("/* fim da leitura */", "{t} termina de ler.") { w, t in w["lendo"] -= 1; w.threads[t].fase = "fora" }
    }

    private static func escrever(_ b: ProgramBuilder) {
        b.act("escrever(dado);", "{t} começa a escrever (acesso exclusivo).") { w, t in
            w["escrevendo"] += 1; w.threads[t].fase = "escrevendo"
            if w["lendo"] > 0 || w["escrevendo"] > 1 { w["violacoes"] += 1 }
        }
        b.act("/* fim da escrita */", "{t} termina de escrever.") { w, t in
            w["escrevendo"] -= 1; w["escritas"] += 1; w.threads[t].fase = "fora"
        }
    }

    private static func adicionarThreads(_ w: inout World, leitor: Int, escritor: Int) {
        for i in 0..<numLeitores {
            w.threads.append(ThreadState(id: w.threads.count, nome: "L\(i)", papel: "leitor", prog: leitor, fase: "fora"))
        }
        for i in 0..<numEscritores {
            w.threads.append(ThreadState(id: w.threads.count, nome: "E\(i)", papel: "escritor", prog: escritor, fase: "fora"))
        }
    }

    private static func laco(_ b: ProgramBuilder) {
        b.label("loop")
        b.jumpIf("fim") { w, t in w.threads[t].regs["r", default: 0] >= rodadas }
        b.act("/* quer acessar */", "{t} quer acessar o dado.") { w, t in
            w.threads[t].fase = "quer"; w.threads[t].regs["r", default: 0] += 1
        }
    }

    private static func fimLaco(_ b: ProgramBuilder) {
        b.jump("loop")
        b.label("fim")
        b.end()
    }

    static func leitoresPrioridadeLeitor() -> Cenario {
        var w = World(semaforos: [(nome: "mutex", valor: 1, binario: true), (nome: "wrt", valor: 1, binario: false)])
        let mutex = 0, wrt = 1

        let l = ProgramBuilder()
        laco(l)
        l.wait(mutex, "sem_wait(&mutex);", "{t} trava mutex.")
        l.act("read_count++;", texto: { w, t in "\(w.threads[t].nome): read_count = \(w["read_count"] + 1)." }) { w, _ in w["read_count"] += 1 }
        l.jumpIf("naoPrimeiro") { w, _ in w["read_count"] != 1 }
        l.wait(wrt, "if (read_count == 1) sem_wait(&wrt);", "{t} é o PRIMEIRO leitor: bloqueia escritores (wrt).")
        l.label("naoPrimeiro")
        l.post(mutex, "sem_post(&mutex);", "{t} solta mutex.")
        entrarLendo(l)
        l.wait(mutex, "sem_wait(&mutex);", "{t} trava mutex.")
        l.act("read_count--;", texto: { w, t in "\(w.threads[t].nome): read_count = \(w["read_count"] - 1)." }) { w, _ in w["read_count"] -= 1 }
        l.jumpIf("naoUltimo") { w, _ in w["read_count"] != 0 }
        l.post(wrt, "if (read_count == 0) sem_post(&wrt);", "{t} é o ÚLTIMO leitor: libera escritores (wrt).")
        l.label("naoUltimo")
        l.post(mutex, "sem_post(&mutex);", "{t} solta mutex.")
        fimLaco(l)

        let e = ProgramBuilder()
        laco(e)
        e.wait(wrt, "sem_wait(&wrt);", "{t} obtém wrt.")
        escrever(e)
        e.post(wrt, "sem_post(&wrt);", "{t} libera wrt.")
        fimLaco(e)

        adicionarThreads(&w, leitor: 0, escritor: 1)
        return Cenario(world: w, programas: [l.p, e.p])
    }

    static func leitoresPrioridadeEscritor() -> Cenario {
        var w = World(semaforos: [(nome: "mutex1", valor: 1, binario: true), (nome: "mutex2", valor: 1, binario: true),
                                  (nome: "wrt", valor: 1, binario: false), (nome: "read_try", valor: 1, binario: false)])
        let m1 = 0, m2 = 1, wrt = 2, readTry = 3

        let l = ProgramBuilder()
        laco(l)
        l.wait(readTry, "sem_wait(&read_try);", "{t} passa por read_try (bloqueia se há escritor esperando).")
        l.wait(m1, "sem_wait(&mutex1);", "{t} trava mutex1.")
        l.act("read_count++;", texto: { w, t in "\(w.threads[t].nome): read_count = \(w["read_count"] + 1)." }) { w, _ in w["read_count"] += 1 }
        l.jumpIf("naoPrimeiro") { w, _ in w["read_count"] != 1 }
        l.wait(wrt, "if (read_count == 1) sem_wait(&wrt);", "{t} é o primeiro leitor: bloqueia escritores.")
        l.label("naoPrimeiro")
        l.post(m1, "sem_post(&mutex1);", "{t} solta mutex1.")
        l.post(readTry, "sem_post(&read_try);", "{t} libera read_try.")
        entrarLendo(l)
        l.wait(m1, "sem_wait(&mutex1);", "{t} trava mutex1.")
        l.act("read_count--;", texto: { w, t in "\(w.threads[t].nome): read_count = \(w["read_count"] - 1)." }) { w, _ in w["read_count"] -= 1 }
        l.jumpIf("naoUltimo") { w, _ in w["read_count"] != 0 }
        l.post(wrt, "if (read_count == 0) sem_post(&wrt);", "{t} é o último leitor: libera escritores.")
        l.label("naoUltimo")
        l.post(m1, "sem_post(&mutex1);", "{t} solta mutex1.")
        fimLaco(l)

        let e = ProgramBuilder()
        laco(e)
        e.wait(m2, "sem_wait(&mutex2);", "{t} trava mutex2.")
        e.act("write_count++;", texto: { w, t in "\(w.threads[t].nome): write_count = \(w["write_count"] + 1)." }) { w, _ in w["write_count"] += 1 }
        e.jumpIf("naoPrimeiro") { w, _ in w["write_count"] != 1 }
        e.wait(readTry, "if (write_count == 1) sem_wait(&read_try);", "{t} é o primeiro escritor: barra NOVOS leitores.")
        e.label("naoPrimeiro")
        e.post(m2, "sem_post(&mutex2);", "{t} solta mutex2.")
        e.wait(wrt, "sem_wait(&wrt);", "{t} obtém wrt.")
        escrever(e)
        e.post(wrt, "sem_post(&wrt);", "{t} libera wrt.")
        e.wait(m2, "sem_wait(&mutex2);", "{t} trava mutex2.")
        e.act("write_count--;", texto: { w, t in "\(w.threads[t].nome): write_count = \(w["write_count"] - 1)." }) { w, _ in w["write_count"] -= 1 }
        e.jumpIf("naoUltimo") { w, _ in w["write_count"] != 0 }
        e.post(readTry, "if (write_count == 0) sem_post(&read_try);", "{t} é o último escritor: libera leitores.")
        e.label("naoUltimo")
        e.post(m2, "sem_post(&mutex2);", "{t} solta mutex2.")
        fimLaco(e)

        adicionarThreads(&w, leitor: 0, escritor: 1)
        return Cenario(world: w, programas: [l.p, e.p])
    }
}
