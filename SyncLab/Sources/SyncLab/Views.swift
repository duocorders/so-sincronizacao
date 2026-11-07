import SwiftUI

struct ContentView: View {
    @State private var selecao: Versao? = .jfDeadlock
    @State private var sim = Simulacao(versao: .jfDeadlock)

    var body: some View {
        NavigationSplitView {
            List(selection: $selecao) {
                ForEach(Problema.allCases) { p in
                    Section(p.rawValue) {
                        ForEach(p.versoes) { v in
                            Label(v.rawValue, systemImage: v.icone).tag(v)
                        }
                    }
                }
            }
            .navigationSplitViewColumnWidth(min: 200, ideal: 230)
        } detail: {
            ExecucaoView(sim: sim)
                .id(sim.versao)
                .navigationTitle(sim.versao.problema.rawValue)
                .navigationSubtitle(sim.versao.rawValue)
        }
        .onChange(of: selecao) {
            if let v = selecao { sim = Simulacao(versao: v) }
        }
    }
}

// MARK: - Tela genérica de execução

struct ExecucaoView: View {
    @Bindable var sim: Simulacao

    var body: some View {
        VStack(spacing: 0) {
            Banner(sim: sim)
            HSplitView {
                VStack(spacing: 12) {
                    Text(sim.versao.resumo)
                        .font(.callout).foregroundStyle(.secondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Group {
                        switch sim.versao.problema {
                        case .filosofos: MesaView(sim: sim)
                        case .produtorConsumidor: BufferView(sim: sim)
                        case .leitoresEscritores: RecursoView(sim: sim)
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                .padding()
                .frame(minWidth: 440)

                PainelLateral(sim: sim)
                    .padding()
                    .frame(minWidth: 320, idealWidth: 360)
            }
            Divider()
            ControlesView(sim: sim).padding(12)
        }
        .animation(.spring(duration: 0.35), value: sim.indice)
        .task(id: sim.tocando) {
            while sim.tocando {
                try? await Task.sleep(for: .seconds(1.0 / sim.velocidade))
                guard !Task.isCancelled else { return }
                sim.avancar()
            }
        }
    }
}

struct Banner: View {
    let sim: Simulacao

    var body: some View {
        let s = sim.atual
        Group {
            if s.deadlock {
                faixa("DEADLOCK: espera circular " + (s.ciclo + [s.ciclo[0]]).map { s.world.threads[$0].nome }.joined(separator: " → "),
                      "exclamationmark.octagon.fill", .red)
            } else if s.travado {
                faixa("TRAVADO: nenhuma thread consegue avançar (count inconsistente)", "hourglass", .orange)
            } else if s.concluido {
                faixa(mensagemFim(s), "checkmark.seal.fill", s.world["perdidas"] > 0 ? .orange : .green)
            }
        }
        .transition(.move(edge: .top).combined(with: .opacity))
    }

    private func mensagemFim(_ s: Snapshot) -> String {
        switch sim.versao.problema {
        case .filosofos: "Concluído: todos comeram, \(s.world["refeicoes"]) refeições, sem deadlock."
        case .produtorConsumidor:
            s.world["perdidas"] > 0
                ? "Terminou, mas count = \(s.world["count"]) (deveria ser 0): \(s.world["perdidas"]) atualização(ões) perdida(s)."
                : "Concluído: \(s.world["consumidos"]) itens consumidos, count = \(s.world["count"])."
        case .leitoresEscritores: "Concluído: \(s.world["escritas"]) escritas, \(s.world["violacoes"]) violações de exclusão."
        }
    }

    private func faixa(_ texto: String, _ icone: String, _ cor: Color) -> some View {
        Label(texto, systemImage: icone)
            .font(.headline).foregroundStyle(.white)
            .frame(maxWidth: .infinity).padding(10).background(cor)
    }
}

// MARK: - Painel lateral

struct PainelLateral: View {
    let sim: Simulacao

    var body: some View {
        VStack(spacing: 12) {
            if sim.versao.problema == .filosofos {
                GrupoCoffman(sim: sim)
            }
            GroupBox("Passo \(sim.indice) de \(sim.passos.count - 1)") {
                VStack(alignment: .leading, spacing: 8) {
                    Text(sim.atual.texto)
                        .fixedSize(horizontal: false, vertical: true)
                    if !sim.atual.linhaC.isEmpty {
                        Text(sim.atual.linhaC)
                            .font(.system(.callout, design: .monospaced))
                            .textSelection(.enabled)
                            .padding(6).frame(maxWidth: .infinity, alignment: .leading)
                            .background(.quaternary, in: .rect(cornerRadius: 6))
                    }
                    Text(sim.versao.arquivoC).font(.caption2).foregroundStyle(.tertiary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            GroupBox("Threads") { ThreadsList(sim: sim) }
            GroupBox("Log") {
                ScrollViewReader { proxy in
                    List(0...sim.indice, id: \.self) { i in
                        Text("#\(i)  \(sim.passos[i].texto)")
                            .font(.callout).id(i)
                            .foregroundStyle(i == sim.indice ? .primary : .secondary)
                    }
                    .onChange(of: sim.indice) { proxy.scrollTo(sim.indice) }
                }
            }
        }
    }
}

struct ThreadsList: View {
    let sim: Simulacao

    var body: some View {
        let w = sim.atual.world
        VStack(alignment: .leading, spacing: 4) {
            ForEach(w.threads) { th in
                HStack {
                    Circle().fill(cor(th)).frame(width: 9)
                    Text(th.nome).font(.system(.body, design: .monospaced)).bold()
                    Text(sim.status(th.id)).foregroundStyle(sim.bloqueada(th.id) ? .red : .secondary)
                    if let reg = th.regs["reg"] {
                        Text("reg=\(reg)").font(.caption.monospaced())
                            .padding(.horizontal, 4).background(.yellow.opacity(0.3), in: .capsule)
                    }
                    Spacer()
                    if th.passosBloqueado > 0 {
                        Label("\(th.passosBloqueado)", systemImage: "hourglass")
                            .font(.caption).foregroundStyle(.secondary)
                            .help("Passos que esta thread passou bloqueada")
                    }
                }
                .font(.callout)
                .padding(.vertical, 1)
                .background(sim.atual.ator == th.id ? Color.accentColor.opacity(0.15) : .clear, in: .rect(cornerRadius: 4))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func cor(_ th: ThreadState) -> Color {
        if th.terminou { return .gray }
        if sim.bloqueada(th.id) { return .red }
        return sim.atual.ator == th.id ? .accentColor : .green
    }
}

struct GrupoCoffman: View {
    let sim: Simulacao
    private let condicoes = ["Exclusão mútua", "Posse e espera", "Não preempção", "Espera circular"]

    var body: some View {
        GroupBox("Condições de Coffman") {
            Grid(alignment: .leading, verticalSpacing: 4) {
                ForEach(condicoes.indices, id: \.self) { i in
                    let quebrada = sim.versao.coffmanQuebrada == i
                    let ativa = !quebrada && (i < 3 || sim.atual.deadlock)
                    GridRow {
                        Image(systemName: quebrada ? "xmark.circle.fill" : ativa ? "checkmark.circle.fill" : "circle")
                            .foregroundStyle(quebrada ? .green : ativa ? .red : .secondary)
                        Text(condicoes[i]).strikethrough(quebrada)
                        if quebrada { Text("quebrada pela solução").font(.caption).foregroundStyle(.green) }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

// MARK: - Jantar dos Filósofos

struct MesaView: View {
    let sim: Simulacao

    var body: some View {
        let s = sim.atual
        let n = Cenarios.numFilosofos
        VStack {
            GeometryReader { geo in
                let c = CGPoint(x: geo.size.width / 2, y: geo.size.height / 2)
                let r = min(geo.size.width, geo.size.height) * 0.36
                let pos: (Double, Double) -> CGPoint = { i, raio in
                    let a = (i / Double(n)) * 2 * .pi - .pi / 2
                    return CGPoint(x: c.x + raio * cos(a), y: c.y + raio * sin(a))
                }
                ZStack {
                    Circle().fill(.brown.opacity(0.15))
                        .frame(width: r * 1.5, height: r * 1.5).position(c)

                    ForEach(s.arestas, id: \.self) { a in
                        let noCiclo = s.ciclo.contains(a.de)
                        Path { p in p.move(to: pos(Double(a.de), r)); p.addLine(to: pos(Double(a.para), r)) }
                            .stroke(noCiclo ? .red : .orange, style: StrokeStyle(lineWidth: noCiclo ? 3 : 2, dash: [6, 4]))
                    }

                    ForEach(0..<n, id: \.self) { g in
                        let dono = s.world.semDono[g]
                        let p = dono.map { pos(Double($0) + (g == $0 ? 0.28 : -0.28), r * 0.72) }
                            ?? pos(Double(g) + 0.5, r * 0.62)
                        VStack(spacing: 0) {
                            Image(systemName: "fork.knife").font(.title2)
                            Text("\(g)").font(.caption2)
                        }
                        .foregroundStyle(dono == nil ? Color.secondary : Color.primary)
                        .help("Garfo \(g)" + (dono.map { " — com F\($0)" } ?? " — livre"))
                        .position(p)
                    }

                    ForEach(0..<n, id: \.self) { i in
                        let e = estado(i)
                        VStack(spacing: 2) {
                            Image(systemName: e.icone)
                                .font(.title)
                                .foregroundStyle(.white)
                                .frame(width: 56, height: 56)
                                .background(e.cor.gradient, in: .circle)
                                .overlay { if s.ator == i { Circle().stroke(Color.accentColor, lineWidth: 3) } }
                                .symbolEffect(.bounce, value: e)
                            Text("F\(i)").font(.headline)
                            Text(e.rotulo).font(.caption).foregroundStyle(.secondary)
                            Text("🍝 \(s.world.threads[i].regs["refeicoes", default: 0])").font(.caption2)
                        }
                        .position(pos(Double(i), r))
                    }
                }
            }
            HStack(spacing: 16) {
                ForEach(EstadoFilosofo.allCases, id: \.self) { e in
                    Label { Text(e.rotulo) } icon: { Circle().fill(e.cor).frame(width: 10) }
                }
                Label { Text("espera (A→B)") } icon: { Rectangle().fill(.orange).frame(width: 14, height: 2) }
                if sim.versao == .jfGarcom {
                    Label("Vagas do garçom: \(s.world.sems[Cenarios.garcomSem])", systemImage: "person.badge.key")
                        .bold()
                }
            }
            .font(.caption)
        }
    }

    private func estado(_ i: Int) -> EstadoFilosofo {
        let th = sim.atual.world.threads[i]
        if th.terminou { return .satisfeito }
        if sim.bloqueada(i) { return .bloqueado }
        return EstadoFilosofo(rawValue: th.fase) ?? .pensando
    }
}

enum EstadoFilosofo: String, CaseIterable {
    case pensando, comFome, comendo, bloqueado, satisfeito

    var rotulo: String {
        switch self {
        case .pensando: "Pensando"
        case .comFome: "Com fome"
        case .comendo: "Comendo"
        case .bloqueado: "Bloqueado"
        case .satisfeito: "Satisfeito"
        }
    }
    var cor: Color {
        switch self {
        case .pensando: .blue
        case .comFome: .orange
        case .comendo: .green
        case .bloqueado: .red
        case .satisfeito: .gray
        }
    }
    var icone: String {
        switch self {
        case .bloqueado: "lock.fill"
        case .comendo: "fork.knife"
        case .satisfeito: "checkmark"
        default: "person.fill"
        }
    }
}

// MARK: - Produtor-Consumidor

struct BufferView: View {
    let sim: Simulacao

    var body: some View {
        let w = sim.atual.world
        let buf = w.arrays["buffer"] ?? []
        VStack(spacing: 24) {
            HStack(spacing: 8) {
                ForEach(buf.indices, id: \.self) { i in
                    VStack(spacing: 4) {
                        Text(w["in"] == i ? "in ↓" : " ").font(.caption.monospaced()).foregroundStyle(.blue)
                        Text(buf[i] == 0 ? "—" : "\(buf[i])")
                            .font(.title2.monospaced()).bold()
                            .frame(width: 64, height: 64)
                            .background(buf[i] == 0 ? Color.secondary.opacity(0.1) : Color.green.opacity(0.35),
                                        in: .rect(cornerRadius: 10))
                            .overlay(RoundedRectangle(cornerRadius: 10).stroke(.secondary.opacity(0.4)))
                        Text("[\(i)]").font(.caption2).foregroundStyle(.secondary)
                        Text(w["out"] == i ? "out ↑" : " ").font(.caption.monospaced()).foregroundStyle(.purple)
                    }
                }
            }

            let ocupados = buf.filter { $0 != 0 }.count
            Grid(alignment: .leading, horizontalSpacing: 24, verticalSpacing: 8) {
                GridRow {
                    metrica("count", w["count"], destaque: w["count"] != ocupados)
                    metrica("posições ocupadas", ocupados)
                }
                GridRow {
                    metrica("produzidos", w["produzidos"])
                    metrica("consumidos", w["consumidos"])
                }
                if sim.versao == .pcQuebrada {
                    GridRow {
                        metrica("atualizações perdidas", w["perdidas"], destaque: w["perdidas"] > 0)
                        metrica("esperado no total", w["esperado"])
                    }
                }
            }

            if sim.versao == .pcCorrigida {
                HStack(spacing: 20) {
                    filaCV("not_full", w.cvFilas[0], w)
                    filaCV("not_empty", w.cvFilas[1], w)
                    Label(w.semDono[0].map { "mutex com \(w.threads[$0].nome)" } ?? "mutex livre",
                          systemImage: w.semDono[0] == nil ? "lock.open" : "lock.fill")
                }
                .font(.callout)
            }
        }
    }

    private func metrica(_ nome: String, _ valor: Int, destaque: Bool = false) -> some View {
        VStack(alignment: .leading) {
            Text(nome).font(.caption).foregroundStyle(.secondary)
            Text("\(valor)").font(.title3.monospaced()).bold().foregroundStyle(destaque ? .red : .primary)
        }
    }

    private func filaCV(_ nome: String, _ fila: [Int], _ w: World) -> some View {
        Label("\(nome): " + (fila.isEmpty ? "ninguém" : fila.map { w.threads[$0].nome }.joined(separator: ", ")),
              systemImage: "moon.zzz")
    }
}

// MARK: - Leitores-Escritores

struct RecursoView: View {
    let sim: Simulacao

    var body: some View {
        let w = sim.atual.world
        let dentro = w.threads.filter { $0.fase == "lendo" || $0.fase == "escrevendo" }
        let esperando = w.threads.filter { sim.bloqueada($0.id) }
        let fora = w.threads.filter { !dentro.map(\.id).contains($0.id) && !esperando.map(\.id).contains($0.id) }

        VStack(spacing: 20) {
            VStack(spacing: 10) {
                Label("Dado compartilhado", systemImage: "cylinder.split.1x2").font(.headline)
                HStack { ForEach(dentro) { ficha($0) } }
                    .frame(minHeight: 64)
                if dentro.isEmpty { Text("vazio").foregroundStyle(.tertiary) }
            }
            .frame(maxWidth: .infinity)
            .padding()
            .background(corRecurso(w).opacity(0.15), in: .rect(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(corRecurso(w), lineWidth: 2))

            HStack(spacing: 24) {
                Label("read_count = \(w["read_count"])", systemImage: "book")
                if sim.versao == .lePrioEscritor { Label("write_count = \(w["write_count"])", systemImage: "pencil") }
                Label("violações = \(w["violacoes"])", systemImage: "exclamationmark.shield")
                    .foregroundStyle(w["violacoes"] > 0 ? .red : .secondary)
            }
            .font(.callout.monospaced())

            GroupBox("Fila de espera (bloqueados)") {
                HStack { ForEach(esperando) { ficha($0) }; Spacer() }.frame(minHeight: 50)
            }
            GroupBox("Fora") {
                HStack { ForEach(fora) { ficha($0) }; Spacer() }.frame(minHeight: 50)
            }
        }
    }

    private func corRecurso(_ w: World) -> Color {
        w["escrevendo"] > 0 ? .purple : w["lendo"] > 0 ? .blue : .secondary
    }

    private func ficha(_ th: ThreadState) -> some View {
        let leitor = th.papel == "leitor"
        return VStack(spacing: 2) {
            Image(systemName: th.terminou ? "checkmark" : leitor ? "book.fill" : "pencil")
                .foregroundStyle(.white)
                .frame(width: 40, height: 40)
                .background((th.terminou ? Color.gray : leitor ? .blue : .purple).gradient, in: .circle)
                .overlay { if sim.atual.ator == th.id { Circle().stroke(Color.accentColor, lineWidth: 3) } }
            Text(th.nome).font(.caption).bold()
        }
        .transition(.scale.combined(with: .opacity))
    }
}

// MARK: - Controles

struct ControlesView: View {
    @Bindable var sim: Simulacao
    @State private var textoSemente = ""

    var body: some View {
        HStack(spacing: 14) {
            ControlGroup {
                Button("Reiniciar", systemImage: "backward.end.fill", action: sim.reiniciar)
                Button("Passo anterior", systemImage: "backward.frame.fill", action: sim.voltar)
                    .keyboardShortcut(.leftArrow, modifiers: [])
                Button(sim.tocando ? "Pausar" : "Executar",
                       systemImage: sim.tocando ? "pause.fill" : "play.fill") {
                    if sim.noFim { sim.reiniciar() }
                    sim.tocando.toggle()
                }
                .keyboardShortcut(.space, modifiers: [])
                Button("Próximo passo", systemImage: "forward.frame.fill", action: sim.avancar)
                    .keyboardShortcut(.rightArrow, modifiers: [])
                Button("Fim", systemImage: "forward.end.fill", action: sim.irParaFim)
            }
            .labelStyle(.iconOnly)
            .controlSize(.large)
            .frame(width: 260)

            Slider(value: Binding(get: { Double(sim.indice) }, set: { sim.indice = Int($0) }),
                   in: 0...Double(max(sim.passos.count - 1, 1)), step: 1)

            Image(systemName: "tortoise")
            Slider(value: $sim.velocidade, in: 0.5...8).frame(width: 100)
            Image(systemName: "hare")

            Divider().frame(height: 24)

            Text("Semente")
            TextField("", text: $textoSemente)
                .frame(width: 70)
                .onSubmit {
                    if let s = UInt64(textoSemente) { sim.semente = s; sim.gerar() }
                }
            Button("Nova execução", systemImage: "shuffle") {
                sim.novaSemente()
                textoSemente = String(sim.semente)
            }
            .help("Gera outra intercalação das threads")
        }
        .onAppear { textoSemente = String(sim.semente) }
    }
}
