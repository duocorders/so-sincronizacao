import Testing
import Foundation
@testable import SyncLab

// Gera as fixtures douradas usadas pela versão Windows (SyncLabWin/tests/fixtures).
// Só roda com SYNCLAB_EXPORT_FIXTURES=<pasta>; sem a variável não faz nada.

private struct PassoFixture: Encodable {
    let ator: Int?
    let texto: String
    let linhaC: String
    let travado: Bool
    let concluido: Bool
    let ciclo: [Int]
    let statusThreads: [String]
    let bloqueadas: [Int]
    let vars: [String: Int]
}

private struct Fixture: Encodable {
    let versao: String
    let semente: UInt64
    let passos: [PassoFixture]
}

@Test func exportFixtures() throws {
    guard let dir = ProcessInfo.processInfo.environment["SYNCLAB_EXPORT_FIXTURES"] else { return }
    let pasta = URL(fileURLWithPath: dir)
    try FileManager.default.createDirectory(at: pasta, withIntermediateDirectories: true)
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys]
    for v in Versao.allCases {
        let nome = String(describing: v)
        for s: UInt64 in [1, 2, 42, 1234] {
            let passos = Executor.executar(Cenarios.criar(v), semente: s).map {
                PassoFixture(ator: $0.ator, texto: $0.texto, linhaC: $0.linhaC, travado: $0.travado,
                             concluido: $0.concluido, ciclo: $0.ciclo, statusThreads: $0.statusThreads,
                             bloqueadas: $0.bloqueadas.sorted(), vars: $0.world.vars)
            }
            let dados = try encoder.encode(Fixture(versao: nome, semente: s, passos: passos))
            try dados.write(to: pasta.appending(path: "\(nome)-s\(s).json"))
        }
    }
}
