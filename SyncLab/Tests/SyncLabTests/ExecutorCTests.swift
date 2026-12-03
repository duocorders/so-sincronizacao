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
    let fim = exec.reproducao.ultimo
    #expect(fim.concluido)
    #expect(fim.world.threads.allSatisfy { $0.regs["refeicoes", default: 0] == 5 })
    #expect(exec.reproducao.passos.contains { $0.world.semDono[0] != nil })
}

@MainActor
@Test(.timeLimit(.minutes(1)))
func deadlockRealAnimaCiclo() async throws {
    let exec = ExecutorC(versao: .jfDeadlock)
    exec.rodar()
    while exec.rodando { try await Task.sleep(for: .milliseconds(100)) }
    #expect(exec.reproducao.ultimo.deadlock)
    #expect(exec.reproducao.ultimo.ciclo.count == 5)
}

@MainActor
@Test(.timeLimit(.minutes(1)))
func grafoRealProvaODeadlock() async throws {
    let exec = ExecutorC(versao: .jfGrafo)
    exec.rodar()
    while exec.rodando { try await Task.sleep(for: .milliseconds(100)) }
    #expect(exec.linhas.contains { $0.texto.contains("DEADLOCK DETECTADO por ciclo") })
    #expect(exec.linhas.contains { $0.texto.contains("Filosofo 0 espera pelo garfo que Filosofo 1 segura") })
    #expect(exec.reproducao.ultimo.deadlock)
}

@MainActor
@Test(.timeLimit(.minutes(1)))
func pararNaoApareceComoConcluido() async throws {
    let exec = ExecutorC(versao: .jfDeadlock)
    exec.rodar()
    while exec.eventos == 0 && exec.rodando { try await Task.sleep(for: .milliseconds(50)) }
    exec.parar()
    while exec.rodando { try await Task.sleep(for: .milliseconds(50)) }
    #expect(exec.codigoSaida != 0)
    #expect(!exec.reproducao.ultimo.concluido)
    #expect(!exec.reproducao.ultimo.travado)
    #expect(exec.reproducao.ultimo.texto.contains("não chegou ao fim"))
}
