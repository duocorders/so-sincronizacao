import Testing
@testable import SyncLab

// Testa a leitura do trace sem rodar nenhum binário: as linhas abaixo são
// exatamente o que os programas C imprimem (sem o prefixo "@@ ").

@Test func traceDoDeadlockFormaCicloDeCinco() {
    var t = TraceReal(versao: .jfDeadlock)
    for i in 0..<5 { t.processar(linha: "ESPERA F\(i) \(i)"); t.processar(linha: "PEGA F\(i) \(i)") }
    for i in 0..<5 { t.processar(linha: "ESPERA F\(i) \((i + 1) % 5)") }
    t.finalizar(deadlock: true, saida: "código 1")
    let fim = t.passos.last!
    #expect(fim.deadlock)
    #expect(Set(fim.ciclo) == Set(0..<5))
    #expect(fim.bloqueadas == Set(0..<5))
}

@Test func traceSemCicloNaoAcusaDeadlock() {
    var t = TraceReal(versao: .jfOrdenacao)
    t.processar(linha: "ESPERA F0 0"); t.processar(linha: "PEGA F0 0")
    t.processar(linha: "ESPERA F4 0")                       // F4 espera F0, sem segurar nada
    t.processar(linha: "ESPERA F0 1"); t.processar(linha: "PEGA F0 1")
    t.processar(linha: "COME F0")
    #expect(t.passos.allSatisfy { $0.ciclo.isEmpty })
    #expect(t.passos.last!.world.threads[0].regs["refeicoes"] == 1)
}

@Test func traceDoGarcomControlaVagas() {
    var t = TraceReal(versao: .jfGarcom)
    for i in 0..<4 { t.processar(linha: "GARCOM_ESPERA F\(i)"); t.processar(linha: "GARCOM_ENTRA F\(i)") }
    t.processar(linha: "GARCOM_ESPERA F4")
    let s = t.passos.last!
    #expect(s.world.sems[ProgramaC.indiceGarcom] == 0)
    #expect(s.bloqueadas.contains(4))
}
