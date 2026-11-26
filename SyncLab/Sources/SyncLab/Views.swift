import SwiftUI

enum ModoExecucao: String, CaseIterable, Identifiable {
    case real, simulacao
    var id: String { rawValue }
    var titulo: String { self == .real ? "Execução real (C)" : "Simulação passo a passo" }
    var icone: String { self == .real ? "terminal" : "slider.horizontal.below.rectangle" }
}

struct ContentView: View {
    @State private var selecao: Versao? = .jfDeadlock
    @State private var sim = Simulacao(versao: .jfDeadlock)
    @State private var exec = ExecutorC(versao: .jfDeadlock)
    @AppStorage("modoExecucao") private var modo: ModoExecucao = .real

    var body: some View {
        NavigationSplitView {
            List(selection: $selecao) {
                ForEach(Problema.allCases) { p in
                    Section {
                        ForEach(p.versoes) { v in
                            Label {
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(v.rawValue)
                                    Text(v.subtitulo).font(.caption).foregroundStyle(.secondary)
                                }
                            } icon: {
                                Image(systemName: v.icone).foregroundStyle(v.ehProblema ? .red : .green)
                            }
                            .padding(.vertical, 2)
                            .help(v.resumo)
                            .tag(v)
                        }
                    } header: {
                        Text(p.rawValue).help(p.descricao)
                    }
                }
            }
            .navigationSplitViewColumnWidth(min: 230, ideal: 260)
        } detail: {
            Group {
                switch modo {
                case .real: ExecucaoView(sim: exec.sim, exec: exec)
                case .simulacao: ExecucaoView(sim: sim)
                }
            }
                .id("\(sim.versao.id)-\(modo.rawValue)")
                .navigationTitle(sim.versao.problema.rawValue)
                .navigationSubtitle(sim.versao.rawValue)
                .toolbar {
                    ToolbarItem(placement: .principal) {
                        Picker("Modo", selection: $modo) {
                            ForEach(ModoExecucao.allCases) { m in
                                Label(m.titulo, systemImage: m.icone).tag(m)
                            }
                        }
                        .pickerStyle(.segmented)
                        .help("Execução real roda o binário C; Simulação mostra passo a passo")
                    }
                    ToolbarItem { StatusChip(sim: modo == .real ? exec.sim : sim, exec: modo == .real ? exec : nil) }
                    ToolbarItem { BotaoComoUsar() }
                }
        }
        .onChange(of: selecao) {
            if let v = selecao {
                sim = Simulacao(versao: v)
                exec.parar()
                exec = ExecutorC(versao: v)
            }
        }
    }
}

// MARK: - Tela genérica de execução

struct ExecucaoView: View {
    @Bindable var sim: Simulacao
    var exec: ExecutorC? = nil

    var body: some View {
        VStack(spacing: 0) {
            Banner(sim: sim)
            HSplitView {
                ScrollView {
                VStack(spacing: 12) {
                    ExplicacaoCard(versao: sim.versao)
                    Group {
                        switch sim.versao.problema {
                        case .filosofos: MesaView(sim: sim)
                        case .produtorConsumidor: BufferView(sim: sim)
                        case .leitoresEscritores: RecursoView(sim: sim)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .frame(height: 460)
                    .overlay { if let exec { AvisoExecucaoReal(exec: exec) } }
                }
                .padding()
                }
                .frame(minWidth: 440)

                PainelLateral(sim: sim, exec: exec)
                    .padding()
                    .frame(minWidth: 320, idealWidth: 360)
            }
            ControlesView(sim: sim, exec: exec)
                .padding(.horizontal, 16).padding(.vertical, 10)
                .background(.bar)
                .overlay(alignment: .top) { Divider() }
        }
        .groupBoxStyle(CartaoStyle())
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
                faixa("TRAVADO: nenhuma thread consegue avançar", "hourglass", .orange)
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
    var exec: ExecutorC? = nil

    var body: some View {
        ScrollView {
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
            if let exec {
                GroupBox("Saída do programa C") { ConsoleC(exec: exec).frame(height: 170) }
            }
            GroupBox(exec == nil ? "Log" : "Eventos (trace)") {
                ScrollViewReader { proxy in
                    List(0...sim.indice, id: \.self) { i in
                        Text("#\(i)  \(sim.passos[i].texto)")
                            .font(.callout).id(i)
                            .foregroundStyle(i == sim.indice ? .primary : .secondary)
                    }
                    .onChange(of: sim.indice) { proxy.scrollTo(sim.indice) }
                    .frame(height: 280)
                }
            }
        }
        .padding(.trailing, 6)
        }
        .scrollIndicators(.visible)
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
        VStack(spacing: 12) {
            GeometryReader { geo in
                let c = CGPoint(x: geo.size.width / 2, y: geo.size.height / 2)
                let r = min(geo.size.width, geo.size.height) * 0.38
                let pos: (Double, Double) -> CGPoint = { f, raio in
                    let a = (f / Double(n)) * 2 * .pi - .pi / 2
                    return CGPoint(x: c.x + raio * cos(a), y: c.y + raio * sin(a))
                }
                ZStack {
                    // Mesa de madeira
                    Circle()
                        .fill(RadialGradient(colors: [Color(red: 0.55, green: 0.38, blue: 0.24),
                                                      Color(red: 0.36, green: 0.23, blue: 0.14)],
                                             center: .center, startRadius: 0, endRadius: r))
                        .overlay(Circle().stroke(Color(red: 0.25, green: 0.15, blue: 0.08), lineWidth: 6))
                        .shadow(color: .black.opacity(0.35), radius: 12, y: 6)
                        .frame(width: r * 1.45, height: r * 1.45)
                        .position(c)

                    // Pratos
                    ForEach(0..<n, id: \.self) { i in
                        let comendo = estado(i) == .comendo
                        ZStack {
                            Circle().fill(.white.opacity(0.9))
                            Circle().stroke(.black.opacity(0.15), lineWidth: 1).padding(5)
                            Text(comendo ? "🍝" : "").font(.title3)
                        }
                        .frame(width: 38, height: 38)
                        .scaleEffect(comendo ? 1.12 : 1)
                        .position(pos(Double(i), r * 0.52))
                    }

                    // Setas de espera (grafo A→B)
                    ForEach(s.arestas, id: \.self) { a in
                        SetaEspera(de: pos(Double(a.de), r), para: pos(Double(a.para), r),
                                   centro: c, noCiclo: s.ciclo.contains(a.de))
                    }

                    // Braços: liga o filósofo ao garfo que ele segura
                    ForEach(0..<n, id: \.self) { g in
                        if let dono = s.world.semDono[g] {
                            Path { p in
                                p.move(to: pos(Double(dono), r))
                                p.addLine(to: pos(fracaoGarfo(g, dono: dono, n: n), r * 0.70))
                            }
                            .stroke(estado(dono).cor.opacity(0.55), style: StrokeStyle(lineWidth: 4, lineCap: .round))
                            .transition(.opacity)
                        }
                    }

                    // Garfos: deslizam até a mão de quem os pega
                    ForEach(0..<n, id: \.self) { g in
                        let dono = s.world.semDono[g]
                        let f = fracaoGarfo(g, dono: dono, n: n)
                        GarfoView(numero: g, cor: dono.map { estado($0).cor })
                            .rotationEffect(.degrees(f / Double(n) * 360))
                            .position(pos(f, dono == nil ? r * 0.50 : r * 0.70))
                            .animation(.spring(response: 0.6, dampingFraction: 0.62), value: dono)
                            .help("Garfo \(g)" + (dono.map { " — com F\($0)" } ?? " — livre"))
                    }

                    // Filósofos
                    ForEach(0..<n, id: \.self) { i in
                        FilosofoView(nome: "F\(i)", estado: estado(i), ativo: s.ator == i,
                                     refeicoes: s.world.threads[i].regs["refeicoes", default: 0])
                            .position(pos(Double(i), r * 1.02))
                    }
                }
            }
            LegendaFilosofos(garcom: sim.versao == .jfGarcom ? s.world.sems[Cenarios.garcomSem] : nil)
        }
    }

    /// Posição angular do garfo (em "unidades de filósofo"), contínua para animar sem dar voltas:
    /// livre = entre os dois pratos; com o vizinho esquerdo/direito = encostado nele.
    private func fracaoGarfo(_ g: Int, dono: Int?, n: Int) -> Double {
        guard let dono else { return Double(g) + 0.5 }
        return dono == g ? Double(g) + 0.2 : Double(g) + 0.8
    }

    private func estado(_ i: Int) -> EstadoFilosofo {
        let th = sim.atual.world.threads[i]
        if th.terminou { return .satisfeito }
        if sim.bloqueada(i) { return .bloqueado }
        return EstadoFilosofo(rawValue: th.fase) ?? .pensando
    }
}

struct GarfoView: View {
    let numero: Int
    let cor: Color?   // nil = livre

    var body: some View {
        ZStack {
            Circle()
                .fill(cor.map { AnyShapeStyle($0.gradient) } ?? AnyShapeStyle(.thinMaterial))
                .overlay(Circle().stroke(.white.opacity(cor == nil ? 0.15 : 0.6), lineWidth: 1.5))
                .shadow(color: (cor ?? .black).opacity(0.5), radius: cor == nil ? 2 : 8)
            Image(systemName: "fork.knife")
                .font(.system(size: 15, weight: .bold))
                .foregroundStyle(cor == nil ? Color.secondary : .white)
        }
        .frame(width: 34, height: 34)
        .overlay(alignment: .bottomTrailing) {
            Text("\(numero)")
                .font(.system(size: 9, weight: .heavy, design: .rounded))
                .foregroundStyle(.white)
                .frame(width: 14, height: 14)
                .background(.black.opacity(0.7), in: .circle)
                .offset(x: 3, y: 3)
        }
        .scaleEffect(cor == nil ? 0.9 : 1.1)
        .symbolEffect(.bounce, value: cor == nil)
    }
}

struct FilosofoView: View {
    let nome: String
    let estado: EstadoFilosofo
    let ativo: Bool
    let refeicoes: Int

    var body: some View {
        VStack(spacing: 4) {
            Image(systemName: estado.icone)
                .font(.system(size: 22, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 54, height: 54)
                .background(estado.cor.gradient, in: .circle)
                .overlay(Circle().stroke(.white.opacity(0.35), lineWidth: 2))
                .overlay { if ativo { Circle().stroke(Color.accentColor, lineWidth: 3).padding(-5) } }
                .shadow(color: estado.cor.opacity(0.6), radius: ativo ? 10 : 4)
                .symbolEffect(.bounce, value: estado)
                .contentTransition(.symbolEffect(.replace))
            HStack(spacing: 4) {
                Text(nome).font(.system(.callout, design: .rounded).bold())
                if refeicoes > 0 {
                    Text("🍝\(refeicoes)").font(.caption2)
                }
            }
            Text(estado.rotulo)
                .font(.caption2.weight(.medium))
                .padding(.horizontal, 6).padding(.vertical, 2)
                .background(estado.cor.opacity(0.2), in: .capsule)
                .foregroundStyle(estado.cor)
        }
    }
}

struct SetaEspera: View {
    let de: CGPoint, para: CGPoint, centro: CGPoint
    let noCiclo: Bool
    @State private var fase: CGFloat = 0

    var body: some View {
        // Curva puxada para fora da mesa, com ponta de seta
        let meio = CGPoint(x: (de.x + para.x) / 2, y: (de.y + para.y) / 2)
        let controle = CGPoint(x: meio.x + (meio.x - centro.x) * 0.5, y: meio.y + (meio.y - centro.y) * 0.5)
        let cor: Color = noCiclo ? .red : .orange
        ZStack {
            Path { p in p.move(to: de); p.addQuadCurve(to: para, control: controle) }
                .stroke(cor, style: StrokeStyle(lineWidth: noCiclo ? 3 : 2, lineCap: .round, dash: [7, 5], dashPhase: fase))
            Image(systemName: "arrowtriangle.right.fill")
                .font(.system(size: 11))
                .foregroundStyle(cor)
                .rotationEffect(.radians(atan2(para.y - controle.y, para.x - controle.x)))
                .position(x: para.x - (para.x - controle.x) * 0.28, y: para.y - (para.y - controle.y) * 0.28)
        }
        .onAppear {
            withAnimation(.linear(duration: 0.8).repeatForever(autoreverses: false)) { fase = -24 }
        }
    }
}

struct LegendaFilosofos: View {
    let garcom: Int?

    var body: some View {
        HStack(spacing: 14) {
            ForEach(EstadoFilosofo.allCases, id: \.self) { e in
                HStack(spacing: 4) {
                    Circle().fill(e.cor).frame(width: 8, height: 8)
                    Text(e.rotulo)
                }
            }
            HStack(spacing: 4) {
                Capsule().fill(.orange).frame(width: 16, height: 3)
                Text("espera")
            }
            if let garcom {
                Label("Vagas do garçom: \(garcom)", systemImage: "person.badge.key")
                    .bold().foregroundStyle(.tint)
            }
        }
        .font(.caption)
        .lineLimit(1)
        .padding(.horizontal, 12).padding(.vertical, 6)
        .background(.thinMaterial, in: .capsule)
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
        VStack(spacing: 20) {
            AtorAgora(sim: sim)
            FaixaPapel(titulo: "Produtores", icone: "arrow.down.circle.fill", cor: .orange, papel: "produtor", sim: sim)
            HStack(spacing: 8) {
                ForEach(buf.indices, id: \.self) { i in
                    VStack(spacing: 4) {
                        Text(w["in"] == i ? "in ↓" : " ").font(.caption.monospaced()).foregroundStyle(.blue)
                        Text(buf[i] == 0 ? "—" : "\(buf[i])")
                            .font(.title3.monospaced()).bold()
                            .lineLimit(1).minimumScaleFactor(0.4)
                            .padding(.horizontal, 4)
                            .frame(width: 72, height: 56)
                            .background(buf[i] == 0 ? Color.secondary.opacity(0.1) : Color.green.opacity(0.35),
                                        in: .rect(cornerRadius: 10))
                            .overlay(RoundedRectangle(cornerRadius: 10).stroke(.secondary.opacity(0.4)))
                        Text("[\(i)]").font(.caption2).foregroundStyle(.secondary)
                        Text(w["out"] == i ? "out ↑" : " ").font(.caption.monospaced()).foregroundStyle(.purple)
                    }
                }
            }

            FaixaPapel(titulo: "Consumidores", icone: "arrow.up.circle.fill", cor: .teal, papel: "consumidor", sim: sim)

            let ocupados = buf.filter { $0 != 0 }.count
            if w["count"] < 0 {
                Label("count = \(w["count"]) é impossível: o consumidor retirou de um buffer que a variável diz estar vazio. É a race condition aparecendo.",
                      systemImage: "exclamationmark.octagon.fill")
                    .font(.callout).foregroundStyle(.red)
                    .padding(8).background(.red.opacity(0.12), in: .rect(cornerRadius: 8))
            }
            Grid(alignment: .leading, horizontalSpacing: 24, verticalSpacing: 8) {
                GridRow {
                    metrica("count", w["count"], destaque: w["count"] != ocupados || w["count"] < 0)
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
            AtorAgora(sim: sim)
            HStack(spacing: 16) {
                Label("Leitores (vários ao mesmo tempo)", systemImage: "book.fill").foregroundStyle(.blue)
                Label("Escritores (acesso exclusivo)", systemImage: "pencil").foregroundStyle(.purple)
            }
            .font(.caption.bold())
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
            Text(leitor ? "leitor" : "escritor").font(.system(size: 9)).foregroundStyle(.secondary)
        }
        .padding(4)
        .background(sim.atual.ator == th.id ? Color.accentColor.opacity(0.18) : .clear, in: .rect(cornerRadius: 8))
        .transition(.scale.combined(with: .opacity))
    }
}

// MARK: - Quem está no comando

/// Mostra qual thread executou o último passo, o papel dela e o que fez.
struct AtorAgora: View {
    let sim: Simulacao

    var body: some View {
        let s = sim.atual
        let th = s.ator.map { s.world.threads[$0] }
        HStack(spacing: 10) {
            Image(systemName: th.map { icone($0.papel) } ?? "play.circle")
                .font(.title2).foregroundStyle(th.map { cor($0.papel) } ?? .secondary)
            VStack(alignment: .leading, spacing: 2) {
                Text(th.map { "\($0.nome) (\($0.papel)) está no comando" } ?? "Nenhuma thread executou ainda")
                    .font(.callout.bold())
                Text(s.texto).font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
        }
        .padding(10)
        .background((th.map { cor($0.papel) } ?? .secondary).opacity(0.12), in: .rect(cornerRadius: 10))
    }

    private func icone(_ papel: String) -> String {
        switch papel {
        case "produtor": "arrow.down.circle.fill"
        case "consumidor": "arrow.up.circle.fill"
        case "leitor": "book.fill"
        case "escritor": "pencil.circle.fill"
        default: "person.fill"
        }
    }

    private func cor(_ papel: String) -> Color {
        switch papel {
        case "produtor": .orange
        case "consumidor": .teal
        case "leitor": .blue
        case "escritor": .purple
        default: .accentColor
        }
    }
}

/// Uma linha com todas as threads de um papel e o estado de cada uma.
struct FaixaPapel: View {
    let titulo: String
    let icone: String
    let cor: Color
    let papel: String
    let sim: Simulacao

    var body: some View {
        let w = sim.atual.world
        HStack(spacing: 10) {
            Label(titulo, systemImage: icone).font(.caption.bold()).foregroundStyle(cor).frame(width: 110, alignment: .leading)
            ForEach(w.threads.filter { $0.papel == papel }) { th in
                let comando = sim.atual.ator == th.id
                let bloq = sim.bloqueada(th.id)
                VStack(spacing: 1) {
                    Text(th.nome).font(.callout.monospaced().bold())
                    Text(comando ? "executando" : th.terminou ? "terminou" : bloq ? "bloqueado" : "pronto")
                        .font(.system(size: 9))
                }
                .padding(.horizontal, 10).padding(.vertical, 4)
                .background(cor.opacity(comando ? 0.35 : 0.1), in: .rect(cornerRadius: 8))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(comando ? cor : bloq ? .red : .clear, lineWidth: 2))
                .foregroundStyle(bloq ? .red : .primary)
            }
            Spacer()
        }
    }
}

// MARK: - Controles

struct ControlesView: View {
    @Bindable var sim: Simulacao
    var exec: ExecutorC? = nil
    @State private var textoSemente = ""

    var body: some View {
        HStack(spacing: 14) {
            HStack(spacing: 4) {
                Button("Reiniciar", systemImage: "backward.end.fill", action: sim.reiniciar)
                    .help("Volta ao passo 0: estado inicial, nenhuma thread executou ainda")
                Button("Voltar", systemImage: "backward.frame.fill", action: sim.voltar)
                    .keyboardShortcut(.leftArrow, modifiers: [])
                    .help("Desfaz o último passo (←)")

                Button(sim.tocando ? "Pausar" : "Executar",
                       systemImage: sim.tocando ? "pause.fill" : "play.fill") {
                    if sim.noFim { sim.reiniciar() }
                    sim.tocando.toggle()
                }
                .buttonStyle(.borderedProminent)
                .keyboardShortcut(.space, modifiers: [])
                .help(sim.tocando ? "Pausa a execução automática (espaço)" : "Avança os passos sozinho, na velocidade escolhida (espaço)")

                Button("Avançar", systemImage: "forward.frame.fill", action: sim.avancar)
                    .keyboardShortcut(.rightArrow, modifiers: [])
                    .help("Executa UMA instrução atômica de UMA thread (→)")
                Button("Fim", systemImage: "forward.end.fill", action: sim.irParaFim)
                    .help("Pula direto para o resultado final da execução")
            }
            .labelStyle(RotuloEmbaixo())

            Text("\(sim.indice)/\(sim.passos.count - 1)")
                .font(.callout.monospacedDigit())
                .foregroundStyle(.secondary)
                .frame(width: 56, alignment: .trailing)

            Text("Passo").font(.caption).foregroundStyle(.secondary)
            Slider(value: Binding(get: { Double(sim.indice) }, set: { sim.indice = Int($0) }),
                   in: 0...Double(max(sim.passos.count - 1, 1)))
                .help("Arraste para ir a qualquer passo da execução")

            Text("Velocidade").font(.caption).foregroundStyle(.secondary)
            Image(systemName: "tortoise")
            Slider(value: $sim.velocidade, in: 0.5...8).frame(width: 100)
                .help("Velocidade da execução automática")
            Image(systemName: "hare")

            Divider().frame(height: 24)

            if let exec {
                BotaoRodarC(exec: exec)
            } else {
            Text("Semente")
                .help("Número que define a ordem em que as threads são escalonadas. A mesma semente sempre repete a mesma execução.")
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
        }
        .onAppear { textoSemente = String(sim.semente) }
    }
}

/// Ícone em cima e texto embaixo: deixa explícito o que cada botão faz.
struct RotuloEmbaixo: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        VStack(spacing: 2) {
            configuration.icon.font(.body)
            configuration.title.font(.caption2)
        }
        .frame(minWidth: 52)
    }
}

// MARK: - Explicações

struct ExplicacaoCard: View {
    let versao: Versao
    @AppStorage("explicacaoAberta") private var aberta = true

    var body: some View {
        GroupBox {
            DisclosureGroup(isExpanded: $aberta) {
                VStack(alignment: .leading, spacing: 12) {
                    secao("Como funciona", "gearshape.2", versao.comoFunciona)
                    VStack(alignment: .leading, spacing: 4) {
                        Label("O que deve acontecer", systemImage: versao.ehProblema ? "exclamationmark.triangle" : "checkmark.seal")
                            .font(.subheadline.bold())
                            .foregroundStyle(versao.ehProblema ? .orange : .green)
                        Text(versao.resultadoEsperado).fixedSize(horizontal: false, vertical: true)
                    }
                    secao("O que observar na tela", "eye", versao.oQueObservar)
                }
                .font(.callout)
                .padding(.top, 8)
                .frame(maxWidth: .infinity, alignment: .leading)
            } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text(versao.problema.descricao).font(.callout).foregroundStyle(.secondary)
                    Text(versao.resumo).font(.callout.bold())
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private func secao(_ titulo: String, _ icone: String, _ itens: [String]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Label(titulo, systemImage: icone).font(.subheadline.bold())
            ForEach(itens, id: \.self) { item in
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text("•").foregroundStyle(.secondary)
                    Text(item).fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }
}

struct BotaoComoUsar: View {
    @State private var aberto = false

    var body: some View {
        Button("Como usar", systemImage: "questionmark.circle") { aberto.toggle() }
            .popover(isPresented: $aberto, arrowEdge: .bottom) {
                VStack(alignment: .leading, spacing: 10) {
                    Text("Como usar o SyncLab").font(.headline)
                    Text("1. Escolha um problema e uma versão na barra lateral.\n   Ícone vermelho = versão que mostra o problema; verde = solução.\n2. Leia o card \"Como funciona\" e o que deve acontecer.\n3. Avance passo a passo e acompanhe a tela, as threads e o log.\n4. Troque a semente para ver outras intercalações.")
                        .fixedSize(horizontal: false, vertical: true)
                    Divider()
                    ForEach(Ajuda.controles, id: \.texto) { c in
                        Label(c.texto, systemImage: c.icone)
                    }
                    Divider()
                    Text("Cada passo executa UMA instrução atômica de UMA thread, escolhida pelo escalonador. A linha de C mostrada é a que acabou de rodar.")
                        .font(.caption).foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding()
                .frame(width: 380)
            }
    }
}

// MARK: - Estilo

/// Cartão arredondado usado em todos os GroupBox das telas de execução.
struct CartaoStyle: GroupBoxStyle {
    func makeBody(configuration: Configuration) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            configuration.label
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(.secondary)
            configuration.content
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.background.secondary, in: .rect(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(.separator.opacity(0.6), lineWidth: 0.5))
    }
}

struct StatusChip: View {
    let sim: Simulacao
    var exec: ExecutorC? = nil

    var body: some View {
        let s = sim.atual
        let (texto, icone, cor): (String, String, Color) =
            exec?.rodando == true ? ("Rodando programa C", "terminal", .blue)
            : s.deadlock ? ("Deadlock", "exclamationmark.octagon.fill", .red)
            : s.travado ? ("Travado", "hourglass", .orange)
            : s.concluido ? ("Concluído", "checkmark.seal.fill", .green)
            : sim.tocando ? ("Executando", "play.circle.fill", .blue)
            : ("Passo \(sim.indice)/\(sim.passos.count - 1)", "circle.dotted", .secondary)
        Label(texto, systemImage: icone)
            .font(.callout.weight(.semibold))
            .foregroundStyle(cor)
            .padding(.horizontal, 10).padding(.vertical, 4)
            .background(cor.opacity(0.15), in: .capsule)
            .contentTransition(.numericText())
            .animation(.snappy, value: texto)
    }
}

// MARK: - Execução real (programa C)

struct BotaoRodarC: View {
    let exec: ExecutorC

    var body: some View {
        if exec.rodando {
            Button("Parar", systemImage: "stop.fill", role: .destructive) { exec.parar() }
        } else {
            Button(exec.execucoes == 0 ? "Rodar programa C" : "Rodar de novo", systemImage: "terminal.fill") { exec.rodar() }
                .buttonStyle(.borderedProminent)
                .tint(.green)
                .keyboardShortcut(.return, modifiers: .command)
                .help("Executa \(exec.comando) com threads reais e anima o que aconteceu (⌘↩)")
        }
    }
}

/// Cobre a animação enquanto o programa roda ou antes da primeira execução.
struct AvisoExecucaoReal: View {
    let exec: ExecutorC

    var body: some View {
        if exec.rodando || exec.execucoes == 0 {
            VStack(spacing: 12) {
                if exec.rodando {
                    ProgressView().controlSize(.large)
                    Text("Rodando \(exec.comando)…").font(.headline)
                    Text("\(exec.eventos) eventos capturados das threads reais").foregroundStyle(.secondary)
                } else {
                    Image(systemName: "terminal").font(.system(size: 40)).foregroundStyle(.secondary)
                    Text("Execução real do programa C").font(.headline)
                    Text("O app roda \(exec.comando), grava o que cada thread fez\ne depois anima tudo aqui, passo a passo.")
                        .multilineTextAlignment(.center).foregroundStyle(.secondary)
                    BotaoRodarC(exec: exec).controlSize(.large)
                }
            }
            .padding(24)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(.ultraThinMaterial, in: .rect(cornerRadius: 16))
            .transition(.opacity)
        }
    }
}

struct ConsoleC: View {
    let exec: ExecutorC

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 1) {
                    ForEach(exec.linhas) { l in
                        Text(l.texto.isEmpty ? " " : l.texto)
                            .font(.system(.caption, design: .monospaced))
                            .foregroundStyle(cor(l.tipo))
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .id(l.id)
                    }
                }
                .textSelection(.enabled)
                .padding(8)
            }
            .background(Color.black.opacity(0.85), in: .rect(cornerRadius: 8))
            .overlay {
                if exec.linhas.isEmpty {
                    Text("A saída do printf aparece aqui.").font(.caption).foregroundStyle(.secondary)
                }
            }
            .onChange(of: exec.linhas.count) { proxy.scrollTo(exec.linhas.count - 1, anchor: .bottom) }
        }
    }

    private func cor(_ t: LinhaSaida.Tipo) -> Color {
        switch t {
        case .normal: Color(white: 0.88)
        case .sucesso: .green
        case .erro: .red
        case .sistema: .cyan
        }
    }
}
