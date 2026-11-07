import Testing
@testable import SyncLab

let sementes: [UInt64] = Array(1...60)

@Test func deadlockSempreFormaCiclo() {
    for s in sementes {
        let fim = Executor.executar(Cenarios.criar(.jfDeadlock), semente: s).last!
        #expect(fim.deadlock, "semente \(s)")
        #expect(fim.ciclo.count == 5)
    }
}

@Test(arguments: [Versao.jfGarcom, .jfOrdenacao])
func solucoesNuncaTravam(_ v: Versao) {
    for s in sementes {
        let passos = Executor.executar(Cenarios.criar(v), semente: s, maxPassos: 5000)
        #expect(passos.last!.concluido, "\(v) semente \(s)")
        #expect(passos.allSatisfy { $0.ciclo.isEmpty })
    }
}

@Test func grafoDetectaDeadlockEmAlgumaSemente() {
    let travou = sementes.contains { Executor.executar(Cenarios.criar(.jfGrafo), semente: $0, maxPassos: 5000).last!.deadlock }
    #expect(travou)
}

@Test func produtorConsumidorCorrigidoConsistente() {
    for s in sementes {
        let fim = Executor.executar(Cenarios.criar(.pcCorrigida), semente: s, maxPassos: 5000).last!
        #expect(fim.concluido)
        #expect(fim.world["count"] == 0)
        #expect(fim.world["consumidos"] == fim.world["esperado"])
    }
}

@Test func produtorConsumidorQuebradoPerdeAtualizacoes() {
    let perdeu = sementes.contains { Executor.executar(Cenarios.criar(.pcQuebrada), semente: $0, maxPassos: 5000).contains { $0.world["perdidas"] > 0 } }
    #expect(perdeu)
}

@Test(arguments: [Versao.lePrioLeitor, .lePrioEscritor])
func leitoresEscritoresExclusao(_ v: Versao) {
    for s in sementes {
        let passos = Executor.executar(Cenarios.criar(v), semente: s, maxPassos: 5000)
        #expect(passos.last!.concluido, "\(v) semente \(s)")
        #expect(passos.allSatisfy { $0.world["violacoes"] == 0 })
    }
}
