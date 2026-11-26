import Testing
import Foundation
@testable import SyncLab

@MainActor
@Test(.timeLimit(.minutes(1)))
func rodaBinarioCReal() async throws {
    let exec = ExecutorC(versao: .pcCorrigida)
    exec.rodar()
    while exec.rodando { try await Task.sleep(for: .milliseconds(100)) }
    #expect(exec.codigoSaida == 0)
    #expect(exec.linhas.contains { $0.texto.contains("TOTAL_CONSUMIDO=80000") })
}

@MainActor
@Test(.timeLimit(.minutes(1)))
func filosofosDoGarcomTerminam() async throws {
    let exec = ExecutorC(versao: .jfGarcom)
    exec.rodar()
    while exec.rodando { try await Task.sleep(for: .milliseconds(100)) }
    let fim = exec.sim.ultimo
    #expect(fim.concluido)
    #expect(fim.world.threads.allSatisfy { $0.regs["refeicoes", default: 0] == 5 })
    #expect(exec.sim.passos.contains { $0.world.semDono[0] != nil })
}

@MainActor
@Test(.timeLimit(.minutes(1)))
func deadlockRealAnimaCiclo() async throws {
    let exec = ExecutorC(versao: .jfDeadlock)
    exec.rodar()
    while exec.rodando { try await Task.sleep(for: .milliseconds(100)) }
    #expect(exec.sim.ultimo.deadlock)
    #expect(exec.sim.ultimo.ciclo.count == 5)
}
