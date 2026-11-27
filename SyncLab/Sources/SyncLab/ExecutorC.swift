import Foundation
import Observation

// Executa os binários C reais do projeto (bin/) e transmite a saída linha a linha.
// Os programas são rodados dentro de um pseudo-terminal (`script`) para que o printf
// saia linha a linha, como no terminal, em vez de ficar preso no buffer do pipe.

extension Versao {
    var binario: String {
        switch self {
        case .jfDeadlock: "jf_deadlock"
        case .jfGrafo: "jf_deadlock_grafo"
        case .jfGarcom: "jf_garcom"
        case .jfOrdenacao: "jf_ordenacao"
        case .pcQuebrada: "pc_quebrada"
        case .pcCorrigida: "pc_corrigida"
        case .lePrioLeitor: "le_prioridade_leitor"
        case .lePrioEscritor: "le_prioridade_escritor"
        }
    }
}

enum Projeto {
    /// Raiz do repositório (pasta com o Makefile). Pode ser trocada pela variável SYNCLAB_ROOT.
    static var raiz: URL {
        if let env = ProcessInfo.processInfo.environment["SYNCLAB_ROOT"] {
            return URL(fileURLWithPath: env)
        }
        // .../so-sincronizacao/SyncLab/Sources/SyncLab/ExecutorC.swift → sobe 4 níveis
        return URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
    }

    static func caminhoBinario(_ v: Versao) -> URL { raiz.appending(path: "bin/\(v.binario)") }
}

struct LinhaSaida: Identifiable {
    enum Tipo { case normal, sucesso, erro, sistema }
    let id: Int
    let texto: String
    let tipo: Tipo
}

@MainActor
@Observable
final class ExecutorC {
    let versao: Versao
    private(set) var linhas: [LinhaSaida] = []
    private(set) var rodando = false
    private(set) var codigoSaida: Int32?
    private(set) var inicio: Date?
    private(set) var fim: Date?
    private(set) var execucoes = 0

    private var processo: Process?
    private var resto = ""
    private var trace: TraceReal
    /// Passos da execução real (um por evento do trace), animados na tela.
    let reproducao: Reproducao
    private(set) var eventos = 0

    init(versao: Versao) {
        self.versao = versao
        self.trace = TraceReal(versao: versao)
        self.reproducao = Reproducao(versao: versao, passos: TraceReal(versao: versao).passos)
    }

    var comando: String { "./bin/\(versao.binario)" }

    func rodar() {
        guard !rodando else { return }
        linhas = []
        resto = ""
        eventos = 0
        trace = TraceReal(versao: versao)
        reproducao.carregar(trace.passos, tocar: false)
        codigoSaida = nil
        fim = nil
        execucoes += 1
        rodando = true
        inicio = .now

        // Sempre passa pelo make primeiro: se o .c mudou, o binário é
        // recompilado; se não mudou, o make não faz nada.
        sistema("$ make bin/\(versao.binario)")
        iniciar(["/usr/bin/make", "-s", "bin/\(versao.binario)"], comTrace: false) { [weak self] codigo in
            guard let self else { return }
            guard codigo == 0, FileManager.default.isExecutableFile(atPath: Projeto.caminhoBinario(self.versao).path) else {
                self.sistema("Falha ao compilar \(self.versao.arquivoC).")
                self.terminou(codigo == 0 ? -1 : codigo)
                return
            }
            self.executarBinario()
        }
    }

    private func executarBinario() {
        sistema("$ \(comando)")
        iniciar(["/usr/bin/script", "-q", "/dev/null", Projeto.caminhoBinario(versao).path], comTrace: true) { [weak self] codigo in
            self?.terminou(codigo)
        }
    }

    func parar() {
        processo?.terminate()
        sistema("Execução interrompida pelo usuário.")
    }

    // MARK: - Interno

    private func iniciar(_ args: [String], comTrace: Bool, aoTerminar: @escaping @MainActor (Int32) -> Void) {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: args[0])
        p.arguments = Array(args.dropFirst())
        p.currentDirectoryURL = Projeto.raiz
        var env = ProcessInfo.processInfo.environment
        env["SYNCLAB_TRACE"] = comTrace ? "1" : "0"
        // Produtor-consumidor gera centenas de milhares de eventos: anima só o começo.
        env["SYNCLAB_TRACE_MAX"] = versao.problema == .produtorConsumidor ? "400" : "5000"
        p.environment = env
        let saida = Pipe()
        p.standardOutput = saida
        p.standardError = saida
        p.standardInput = Pipe()   // mantém o stdin aberto (evita o ^D do `script`)

        saida.fileHandleForReading.readabilityHandler = { [weak self] h in
            let dados = h.availableData
            guard !dados.isEmpty, let texto = String(data: dados, encoding: .utf8) else { return }
            Task { @MainActor in self?.receber(texto) }
        }
        p.terminationHandler = { proc in
            saida.fileHandleForReading.readabilityHandler = nil
            let resto = saida.fileHandleForReading.readDataToEndOfFile()
            let codigo = proc.terminationStatus
            Task { @MainActor [weak self] in
                if let t = String(data: resto, encoding: .utf8), !t.isEmpty { self?.receber(t) }
                self?.descarregar()
                aoTerminar(codigo)
            }
        }
        do {
            try p.run()
            processo = p
        } catch {
            sistema("Falha ao executar: \(error.localizedDescription)")
            terminou(-1)
        }
    }

    private func receber(_ texto: String) {
        resto += texto.replacingOccurrences(of: "\r", with: "").replacingOccurrences(of: "^D", with: "")
        while let i = resto.firstIndex(of: "\n") {
            adicionar(String(resto[..<i]))
            resto = String(resto[resto.index(after: i)...])
        }
    }

    private func descarregar() {
        if !resto.isEmpty { adicionar(resto); resto = "" }
    }

    private func adicionar(_ texto: String) {
        if texto.hasPrefix("@@ ") {
            trace.processar(linha: String(texto.dropFirst(3)))
            eventos += 1
            return
        }
        let t = texto.uppercased()
        let tipo: LinhaSaida.Tipo =
            t.contains("DEADLOCK DETECTADO") || t.contains("INCONSISTENTE") || t.contains("NAO BATE") ? .erro
            : t.contains("COMENDO") || t.contains("SEM DEADLOCK") || t.contains("SEMPRE IDENTICO") ? .sucesso
            : .normal
        linhas.append(LinhaSaida(id: linhas.count, texto: texto, tipo: tipo))
    }

    private func sistema(_ texto: String) {
        linhas.append(LinhaSaida(id: linhas.count, texto: texto, tipo: .sistema))
    }

    private func terminou(_ codigo: Int32) {
        let deadlock = linhas.contains { $0.texto.contains("DEADLOCK DETECTADO") }
        trace.finalizar(deadlock: deadlock, saida: "código \(codigo)")
        reproducao.carregar(trace.passos, tocar: true)
        codigoSaida = codigo
        fim = .now
        rodando = false
        processo = nil
    }

    var duracao: TimeInterval? {
        guard let inicio else { return nil }
        return (fim ?? .now).timeIntervalSince(inicio)
    }
}
