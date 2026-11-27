# SyncLab para Windows — design

Data: 2026-11-27 · Branch: `feat/synclab-app`

## Intenção e porquê

O SyncLab (app macOS em SwiftUI, pasta `SyncLab/`) visualiza os três problemas de
sincronização do trabalho (Jantar dos Filósofos, Produtor-Consumidor,
Leitores-Escritores) em dois modos: **Simulação** passo a passo com semente e
**Execução real**, que roda os binários C (pthreads) e anima o trace `@@`.

O professor precisa rodar o app **na máquina Windows dele**. Ele deve baixar,
dar dois cliques e usar, sem instalar Swift, compilador, WSL ou runtime. Tem que ser
um **app desktop** (o usuário descartou página web). A tela deve ter **o mesmo
layout e os mesmos componentes** do app de Mac.

## Objetivos

- Um `.exe` portátil para Windows 10/11 x64 que abre o SyncLab numa janela própria.
- Layout, textos, cores, ícones (equivalentes), tooltips e atalhos iguais aos de
  `SyncLab/Sources/SyncLab/Views.swift`, componente por componente.
- Os dois modos funcionando no Windows, **inclusive a Execução real** com os
  programas C compilados para Windows e embutidos no app.
- Mesma semente → mesma execução que o app de Mac (paridade do escalonador).
- Modo claro e escuro seguindo o sistema, como o SwiftUI faz.

## Não-objetivos

- Mudar o app de Mac (só ganha um helper de teste para gerar fixtures, ver abaixo).
- Versão web, auto-update, assinatura de código, loja da Microsoft.
- Funcionalidades novas ou mudanças de texto/didática.
- Build para Linux (se sair de graça com o Electron, ótimo, mas não é testado).

## Anti-objetivos (falha mesmo que "funcione")

- Parecer site: barra de rolagem da página inteira, links sublinhados, seleção de
  texto em tudo, menu de contexto do Chromium, atalho de reload/devtools no build final.
- Exigir que o professor instale qualquer coisa (DLL do MinGW, .NET, VC++ runtime, Node).
- Execução real "quebrada em silêncio" no Windows: printf preso no buffer até o fim,
  semáforo virando no-op (o bug que o `sem_compat.h` já corrigiu no macOS), processo
  órfão depois de fechar a janela.

## Restrições

- **Prazo: amanhã (2026-11-28).** Cada etapa deve deixar um zip usável, para que um corte
  de última hora ainda entregue algo. Ordem: (1) Simulação com o layout completo → zip;
  (2) Execução real → zip; (3) acabamento visual.
- O teste no Windows é feito pelo usuário num **outro notebook Windows**. Não há CI nem
  push: o zip é gerado no Mac.

- SwiftUI/AppKit não existem no Windows: a interface é reescrita; a lógica é traduzida.
- O dev só tem Mac (Apple Silicon). Build e testes automatizados rodam no Mac.
- O modo real hoje depende de `/usr/bin/script` (pseudo-terminal para o printf não
  bufferizar) e de `make` para compilar sob demanda. Nenhum dos dois existe no Windows.
- SF Symbols não podem ser distribuídos fora de plataformas Apple: os ícones serão trocados por equivalentes.
- Preferências globais do usuário: TypeScript strict sem `any`, Zustand para estado de
  cliente, feature-first (`modules/<feature>` + `shared/`), tokens de design, UI em PT-BR.

## Abordagens consideradas

| Abordagem | Prós | Contras | Decisão |
|---|---|---|---|
| **Electron + React/TS** | Layout idêntico rápido com CSS; build do Windows feito no Mac; roda no Mac para testar | ~100 MB; HTML por dentro (invisível ao usuário) | **Escolhida pelo usuário** |
| Tauri + React/TS | ~10 MB | Build do Windows exige Windows/CI; mais peças (Rust) | Descartada |
| Avalonia (C#) | Nativo sem HTML; `.exe` único buildado no Mac | Replicar cards/mesa dá mais trabalho | Oferecida, não escolhida |
| Swift no Windows (SwiftCrossUI/WinUI) | Reaproveita a lógica Swift | UI imatura, não fica igual | Descartada |
| Página web só com a Simulação | Zero instalação | Não é desktop; perde a Execução real | Recusada pelo usuário |

## Design

### Estrutura

Nova pasta `SyncLabWin/` na raiz do repo, ao lado de `SyncLab/` (que não muda).

```
SyncLabWin/
  package.json, tsconfig*.json, vite config, electron-builder config
  electron/
    main.ts          # janela, ciclo de vida, IPC, spawn dos .exe
    preload.ts       # API tipada exposta ao renderer (contextIsolation on, nodeIntegration off)
  src/
    modules/
      engine/        # tradução 1:1 de Engine.swift, Model.swift (parte não-UI), Cenarios.swift,
                     # Explicacoes.swift, TraceReal.swift — TS puro, sem React
      simulacao/     # store Zustand equivalente a `Simulacao` (passos, indice, tocando, velocidade, semente)
      execucao-real/ # store equivalente a `ExecutorC` (linhas, rodando, codigoSaida, duração) + cliente IPC
      telas/         # componentes: ContentView, ExecucaoView, Banner, PainelLateral, ThreadsList,
                     # GrupoCoffman, MesaView, GarfoView, FilosofoView, SetaEspera, LegendaFilosofos,
                     # BufferView, RecursoView, AtorAgora, FaixaPapel, ControlesView, ExplicacaoCard,
                     # BotaoComoUsar, StatusChip, BotaoRodarC, AvisoExecucaoReal, ConsoleC
    shared/
      ui/            # GroupBox (CartaoStyle), Tooltip, Popover, SegmentedControl, Slider, Splitter, Icon
      theme/         # tokens (cores semânticas claro/escuro, espaçamento, raio, tipografia)
  resources/bin/     # .exe dos programas C (gerados pelo Makefile, não versionados)
  tests/             # Vitest
```

Os nomes dos componentes seguem os structs de `Views.swift` para facilitar comparar
os dois apps lado a lado.

### Motor (paridade com o Swift)

- Tradução direta de `Engine.swift`: `Op` vira união discriminada; `Acao`/`Predicado`/`Texto`
  viram funções; `ProgramBuilder` com rótulos; `Executor.executar` com `maxPassos = 5000`.
- `World` é struct com semântica de valor no Swift. Em TS, cada `Snapshot` guarda uma
  cópia profunda do `World` (`structuredClone`; `World` não contém funções), e as `Acao`
  recebem o `World` mutável do passo corrente.
- **RNG:** `SplitMix64` com `BigInt` (aritmética 64 bits com wrap, idêntica ao Swift) e
  a mesma escolha de índice de `randomElement(using:)` do Swift (`Int.random(in:using:)`,
  método de Lemire com rejeição). É isso que garante "mesma semente = mesma execução".
- **Fixtures douradas:** um teste/helper novo em `SyncLab/Tests` exporta, para cada
  versão e algumas sementes (ex.: 1, 2, 42, 1234), a sequência de `(ator, texto, linhaC,
  travado, concluido, ciclo)` em JSON dentro de `SyncLabWin/tests/fixtures/`. Os testes
  Vitest comparam o motor TS com essas fixtures passo a passo. Também são portados os
  testes de `CenariosTests.swift`.
- `TraceReal.swift` é traduzido com a mesma lógica de parsing das linhas `@@`.

### Execução real no Windows

- **Compilação:** novo alvo `make win` no `Makefile` usando `x86_64-w64-mingw32-gcc`
  (`brew install mingw-w64`) com `-static` (winpthreads embutido, nenhuma DLL extra),
  saída em `bin/win/*.exe`, copiada para `SyncLabWin/resources/bin/` no build do app.
  `sem_compat.h` já cai no `<semaphore.h>` do winpthreads; `usleep` e
  `pthread_barrier_*` existem no MinGW. O build deve confirmar isso.
- **Buffer do printf:** em vez do `script`, `include/trace.h` ganha uma função
  `__attribute__((constructor))` que, só quando `SYNCLAB_TRACE` está ligado, faz
  `setvbuf(stdout, NULL, _IONBF, 0)`. Sem a variável, `make run-*` continua igual. O app
  de Mac continua funcionando (o `script` passa a ser redundante, mas não é removido).
- **Processo:** o main do Electron faz `spawn` do `.exe` com `SYNCLAB_TRACE=1` e
  `SYNCLAB_TRACE_MAX` (400 para produtor-consumidor, 5000 nos demais, como hoje), lê
  stdout e stderr linha a linha e envia ao renderer por IPC (`linha`, `fim(codigo)`).
  A regra de linha `@@ ` → trace e a classificação erro/sucesso/normal são as mesmas do
  `ExecutorC.swift`.
- **Parar:** `child.kill()`. Ao trocar de versão, trocar de modo ou fechar a janela,
  qualquer processo vivo é encerrado.
- **Binário ausente:** mensagem de erro clara no console C (não existe "compilar sob demanda" no Windows).
- Em dev no Mac, o mesmo código roda os binários nativos de `bin/`, para testar o fluxo.

### Interface

- Janela "SyncLab", mínimo 1000×640, barra de título nativa do Windows, sem menu do
  Chromium; devtools/reload só em dev.
- A toolbar do macOS (título "Problema / Versão", seletor segmentado de modo,
  StatusChip, "Como usar") vira uma barra superior dentro da janela com o mesmo conteúdo e a mesma ordem.
- Barra lateral, cards, área central (460 px de altura), painel direito redimensionável
  (equivalente ao `HSplitView`, mínimo 440/320), barra de controles com rótulos, slider de
  passo, velocidade 🐢–🐇, semente, "Nova execução", "Rodar programa C", "Parar".
- Atalhos: ← / → / espaço iguais; **Ctrl+Enter** no lugar de ⌘↩. Tooltips nos mesmos
  elementos e com os mesmos textos dos `.help(...)`.
- Modo escolhido persiste entre aberturas (equivalente ao `@AppStorage`).
- Animação ao mudar de passo (o Swift usa spring de 0,35 s) com transições CSS.
- Ícones: um mapa SF Symbol → ícone equivalente de um conjunto livre (ex.: Lucide), com as mesmas cores vermelho/verde.
- Cores via tokens que imitam as cores semânticas do macOS (azul pensando, laranja
  com fome, verde comendo, vermelho bloqueado, roxo escritor...) nas duas aparências.

### Distribuição

- **Entrega: um zip** `SyncLab-Windows.zip` com a pasta descompactada do app
  (`win-unpacked`, x64) e um `LEIA-ME.txt` na raiz. *(Decisão do Claude:* o alvo `portable`
  extrai tudo para `%TEMP%` a cada abertura e de lá dispara os `.exe` do C sem assinatura,
  o que antivírus/AppLocker de máquina gerenciada costumam barrar, quebrando
  justamente a Execução real. O zip também leva as instruções junto com o app.)
- Gerado no Mac com `electron-builder --win dir --x64` (sem instalador, então sem NSIS;
  se a edição de ícone/metadados do `.exe` exigir Wine, ela é desligada) e compactado em zip.
- O professor descompacta e abre `SyncLab.exe`. O caminho do zip até ele (e-mail,
  Drive, Release) fica com o usuário; o build só gera o arquivo.
- Sem assinatura: o Windows mostra o aviso do SmartScreen ("Mais informações →
  Executar assim mesmo"). O `LEIA-ME.txt` explica isso em 3 linhas.

### Verificação

- `tsc --noEmit`, lint e Vitest (paridade com as fixtures + testes portados) passando.
- Rodar o app no Mac (`npm run dev`) e comparar lado a lado com o app Swift, tela por
  tela, nas 8 versões e nos 2 modos.
- Smoke test no notebook Windows (feito pelo usuário, com um roteiro curto que o build entrega): abrir o `.exe`, rodar Simulação e Execução real de cada
  versão; o deadlock é detectado e o "Parar" encerra o processo.

## Deixado para quem for construir

- Ferramentas exatas de build (vite-plugin-electron ou electron-vite), lint e splitter.
- Escolha do conjunto de ícones e o mapeamento de cada SF Symbol.
- Formato exato das fixtures e quantas sementes por versão.
- Se a paridade por fixtures ameaçar o prazo, ela fica para depois da etapa (1), mas os
  testes portados de `CenariosTests.swift` entram desde o início.
- Detalhes de geometria da mesa/buffer, lidos de `Views.swift`.
