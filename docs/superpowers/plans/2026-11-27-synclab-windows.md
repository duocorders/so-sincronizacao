# SyncLab para Windows — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App desktop Electron (`SyncLabWin/`) que reproduz o SyncLab de Mac (mesmo layout, componentes, textos, dois modos) e é entregue como `SyncLab-Windows.zip` para Windows 10/11 x64.

**Architecture:** Motor, cenários e parser de trace traduzidos 1:1 do Swift para TypeScript puro (`src/modules/engine`), estado em stores Zustand, telas React que espelham os structs de `Views.swift`. O processo main do Electron roda os `.exe` C (MinGW, estáticos) e transmite stdout/stderr ao renderer por IPC.

**Tech Stack:** Electron, electron-vite, React 18, TypeScript strict, Zustand, lucide-react, Vitest, ESLint (typescript-eslint), electron-builder, mingw-w64 (Homebrew).

**Spec:** `docs/superpowers/specs/2026-11-27-synclab-windows-design.md`

## Global Constraints

- Prazo: 2026-11-28. Ordem: (1) Simulação + layout → zip; (2) Execução real → zip; (3) acabamento.
- Não alterar `SyncLab/Sources/` (app de Mac). Permitido: novo teste exportador em `SyncLab/Tests/`, `include/trace.h` (constructor) e `Makefile` (alvo `win`).
- TypeScript `strict`, sem `any`. Feature-first: `src/modules/<feature>` + `src/shared/`.
- Cores/espaçamento/raio/tipografia só via tokens CSS (`src/shared/theme/tokens.css`), claro e escuro via `prefers-color-scheme`.
- Todos os textos de UI copiados literalmente do Swift (`Views.swift`, `Model.swift`, `Explicacoes.swift`), em PT-BR.
- Janela "SyncLab", mínimo 1000×640; sem menu do Chromium; devtools/reload só em dev.
- Atalhos: ← voltar, → avançar, espaço executar/pausar, **Ctrl+Enter** rodar C.
- `SYNCLAB_TRACE=1`; `SYNCLAB_TRACE_MAX` = `400` para produtor-consumidor, `5000` nos demais.
- Execução: `maxPassos = 5000`; velocidade 0.5…8 passos/s (padrão 2); semente padrão 1, "Nova execução" sorteia 1…99999.
- Entrega: zip da pasta `win-unpacked` (x64) + `LEIA-ME.txt`. Sem instalador, sem assinatura.
- Commits frequentes no branch `feat/synclab-app`; nunca push.

## Review Focus

1. Trocar de versão/modo ou fechar a janela com um `.exe` rodando (o deadlock nunca termina sozinho) → o processo é morto, nenhuma linha antiga aparece na tela nova, nenhum processo órfão. Teste na Task 9.
2. App descompactado em caminho com espaços e acentos (`C:\Users\José\Área de Trabalho\SyncLab`) → a Execução real funciona (spawn sem shell, args em array). Teste na Task 9.
3. Saída UTF-8 com caracteres acentuados partida no meio entre dois chunks do pipe → o texto não vira `�`. Teste na Task 9.
4. Digitar espaço ou setas no campo Semente → não dispara executar/avançar. Teste na Task 6.
5. Executar em velocidade 8 até o fim, ou trocar de versão durante o play → para no último passo, sem timer órfão avançando a store nova. Teste na Task 4.

---

### Task 1: Scaffold do app Electron

**Files:**
- Create: `SyncLabWin/package.json`, `SyncLabWin/electron.vite.config.ts`, `SyncLabWin/tsconfig.json`, `SyncLabWin/tsconfig.node.json`, `SyncLabWin/tsconfig.web.json`, `SyncLabWin/eslint.config.js`, `SyncLabWin/vitest.config.ts`, `SyncLabWin/electron/main.ts`, `SyncLabWin/electron/preload.ts`, `SyncLabWin/src/index.html`, `SyncLabWin/src/main.tsx`, `SyncLabWin/src/App.tsx`, `SyncLabWin/.gitignore`
- Test: `SyncLabWin/tests/smoke.test.ts`

**Interfaces:**
- Produces: scripts npm `dev`, `build`, `typecheck` (`tsc --noEmit -p tsconfig.web.json && tsc --noEmit -p tsconfig.node.json`), `lint`, `test` (`vitest run`), `dist:win` (Task 8). Alias `@/` → `src/`.

- [ ] **Step 1:** Criar os arquivos acima à mão (sem o template interativo). `main.ts`: `BrowserWindow` 1200×780, `minWidth 1000`, `minHeight 640`, `title "SyncLab"`, `autoHideMenuBar`, `Menu.setApplicationMenu(null)` fora de dev, `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. `.gitignore`: `node_modules`, `out`, `dist`, `resources/bin`.
- [ ] **Step 2:** `tests/smoke.test.ts` com `expect(1 + 1).toBe(2)`; rodar `npm install && npm run typecheck && npm run lint && npm test` → tudo passa.
- [ ] **Step 3:** `npm run dev` abre a janela "SyncLab" vazia (verificar visualmente e fechar).
- [ ] **Step 4:** Commit `chore(win): scaffold Electron app for SyncLab Windows`.

### Task 2: Fixtures douradas do Swift

**Files:**
- Create: `SyncLab/Tests/SyncLabTests/ExportFixturesTests.swift`
- Create (gerados): `SyncLabWin/tests/fixtures/<versao>-s<semente>.json`

**Interfaces:**
- Produces: JSON `{ versao: string, semente: number, passos: { ator: number|null, texto: string, linhaC: string, travado: boolean, concluido: boolean, ciclo: number[], statusThreads: string[], bloqueadas: number[], vars: Record<string, number> }[] }`. `versao` = nome do case Swift (`jfDeadlock`, `pcQuebrada`...). `bloqueadas` ordenado.

- [ ] **Step 1:** Teste Swift que só roda com `SYNCLAB_EXPORT_FIXTURES=<dir>` (senão retorna sem fazer nada). Para as 8 versões × sementes `[1, 2, 42, 1234]`, chama `Executor.executar(Cenarios.criar(v), semente: s)` e grava o JSON.
- [ ] **Step 2:** Rodar `cd SyncLab && SYNCLAB_EXPORT_FIXTURES=$PWD/../SyncLabWin/tests/fixtures swift test --filter ExportFixtures` → 32 arquivos gerados; `swift test` sem a variável continua verde.
- [ ] **Step 3:** Commit `test(synclab): export golden simulation fixtures for Windows port`.

### Task 3: Motor e cenários em TypeScript

**Files:**
- Create: `SyncLabWin/src/modules/engine/rng.ts`, `types.ts`, `executor.ts`, `programBuilder.ts`, `cenarios.ts`, `catalogo.ts` (Problema/Versao + `resumo`, `icone`, `arquivoC`, `binario`, `coffmanQuebrada`, `subtitulo`, `descricao`, `ehProblema`), `explicacoes.ts` (incl. `Ajuda`), `index.ts`
- Test: `SyncLabWin/tests/engine/rng.test.ts`, `cenarios.test.ts`, `paridade.test.ts`

**Interfaces:**
- Produces:
  - `type VersaoId = 'jfDeadlock'|'jfGrafo'|'jfGarcom'|'jfOrdenacao'|'pcQuebrada'|'pcCorrigida'|'lePrioLeitor'|'lePrioEscritor'`; `type ProblemaId = 'filosofos'|'produtorConsumidor'|'leitoresEscritores'`
  - `VERSOES: Record<VersaoId, VersaoInfo>` com `{ titulo, problema, icone, arquivoC, binario, resumo, subtitulo, ehProblema, coffmanQuebrada: number|null }`; `PROBLEMAS: Record<ProblemaId, { titulo, descricao, versoes: VersaoId[] }>`
  - `class SplitMix64 { constructor(state: bigint); next(): bigint; nextBelow(upper: number): number }`
  - `interface World { sems: number[]; semNomes: string[]; semBinario: boolean[]; semDono: (number|null)[]; cvNomes: string[]; cvFilas: number[][]; vars: Record<string, number>; arrays: Record<string, number[]>; threads: ThreadState[] }` + `getVar(w, nome): number`
  - `interface Snapshot { world: World; ator: number|null; texto: string; linhaC: string; arestas: {de: number; para: number}[]; ciclo: number[]; travado: boolean; concluido: boolean; statusThreads: string[]; bloqueadas: number[] }` + `isDeadlock(s): boolean`
  - `executar(c: Cenario, semente: number, maxPassos = 5000): Snapshot[]`; `criarCenario(v: VersaoId): Cenario`; `NUM_FILOSOFOS`, `BUFFER_SIZE`

- [ ] **Step 1: Testes que falham.** `rng.test.ts`: os 3 primeiros `next()` de `new SplitMix64(1n)` e de `42n` batem com os valores impressos por Swift (obter com `swift -e` usando o struct de `Engine.swift`). `cenarios.test.ts`: porte literal dos 6 testes de `CenariosTests.swift` (sementes 1…60). `paridade.test.ts`: para cada fixture, `executar(criarCenario(versao), semente)` tem o mesmo número de passos e cada passo tem `ator`, `texto`, `linhaC`, `travado`, `concluido`, `ciclo`, `statusThreads`, `bloqueadas`, `world.vars` iguais.
- [ ] **Step 2:** `npm test` → FAIL (módulos inexistentes).
- [ ] **Step 3:** Implementar traduzindo `Engine.swift`, `Cenarios.swift`, `Model.swift` (parte não-UI) e `Explicacoes.swift` linha a linha. `World` é clonado com `structuredClone` em cada `snapshot`. `nextBelow` replica `next(upperBound:)` do Swift (Lemire) com BigInt:

```ts
nextBelow(upper: number): number {
  const u = BigInt(upper), M = (1n << 64n) - 1n
  let m = this.next() * u
  if ((m & M) < u) {
    const t = ((1n << 64n) - u) % u
    while ((m & M) < t) m = this.next() * u
  }
  return Number(m >> 64n)
}
```

  A escolha da thread é `prontas[rng.nextBelow(prontas.length)]`.
- [ ] **Step 4:** `npm test` → PASS (todos os 32 fixtures + 6 testes portados). Se a paridade travar o prazo: marcar `paridade.test.ts` com `describe.skip` e seguir (spec permite), com os testes portados verdes.
- [ ] **Step 5:** Commit `feat(win): port simulation engine and scenarios to TypeScript`.

### Task 4: Store da simulação

**Files:**
- Create: `SyncLabWin/src/modules/simulacao/store.ts`, `useTocar.ts`
- Test: `SyncLabWin/tests/simulacao/store.test.ts`

**Interfaces:**
- Consumes: `executar`, `criarCenario`, `Snapshot`, `VersaoId` (Task 3).
- Produces: `createSimulacaoStore(versao: VersaoId, origem: { semente: number } | { passos: Snapshot[] })` → store Zustand (vanilla + hook `useStore`) com estado `{ versao, passos, indice, tocando, velocidade, semente, ehReal }` e ações `avancar()`, `voltar()`, `reiniciar()`, `irParaFim()`, `setIndice(i)`, `setTocando(b)`, `setVelocidade(v)`, `setSemente(s)` (regera), `novaSemente()`, `carregar(passos, tocar)`; seletores `atual`, `noFim`, `ultimo`. `useTocar(store)`: enquanto `tocando`, chama `avancar()` a cada `1000/velocidade` ms; limpa o timer ao desmontar ou trocar de store.

- [ ] **Step 1: Testes.** `avancar` no último passo põe `tocando=false` e não passa do fim; `voltar` em 0 fica em 0; `setSemente(7)` regera e zera `indice`; `carregar([..3 passos], true)` → `indice 0`, `tocando true`; `carregar([1 passo], true)` → `tocando false`. Review Focus 5: com `vi.useFakeTimers`, `useTocar` em velocidade 8 até o fim para em `passos.length-1`; desmontar o hook e avançar timers não muda mais o `indice`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat(win): simulation store with playback`.

### Task 5: Tema e componentes base

**Files:**
- Create: `SyncLabWin/src/shared/theme/tokens.css`, `global.css`; `SyncLabWin/src/shared/ui/GroupBox.tsx` (equivalente a `CartaoStyle`), `Tooltip.tsx`, `Popover.tsx`, `SegmentedControl.tsx`, `Slider.tsx`, `Splitter.tsx`, `Icon.tsx`, `Button.tsx`
- Test: `SyncLabWin/tests/shared/icon.test.ts`

**Interfaces:**
- Produces: `<GroupBox title?: ReactNode>`, `<Tooltip text: string>` (envolve filho, aparece após ~500 ms como o `.help`), `<Popover open onClose anchor>`, `<SegmentedControl<T> value options: {value: T; label: string; icon: IconName}[] onChange>`, `<Slider min max step value onChange>`, `<Splitter left right minLeft=440 minRight=320 initialRight=360>`, `<Icon name: IconName>` com `ICONES: Record<string, LucideIcon>` mapeando **todos** os SF Symbols usados em `Views.swift`/`Model.swift`.
- Tokens: `--cor-pensando` (azul), `--cor-fome` (laranja), `--cor-comendo` (verde), `--cor-bloqueado` (vermelho), `--cor-escritor` (roxo), `--cor-leitor` (azul), `--cor-problema`/`--cor-solucao`, superfícies `--bg-janela`, `--bg-barra`, `--bg-cartao`, `--bg-quaternario`, texto primário/secundário/terciário; valores das cores de sistema do macOS em claro e escuro. `global.css`: fonte `system-ui, "Segoe UI"`, `user-select: none` exceto onde o Swift tem `.textSelection`, sem scroll no `body`, scrollbars finas.

- [ ] **Step 1:** Teste: todo símbolo usado (`grep -o 'systemName: "[^"]*"\|icone.*"[a-z.]*"'` listado como array no teste) tem entrada em `ICONES`. FAIL → implementar → PASS.
- [ ] **Step 2:** Commit `feat(win): theme tokens and base UI components`.

### Task 6: Casca da tela e painéis genéricos

**Files:**
- Create: `SyncLabWin/src/modules/telas/ContentView.tsx`, `BarraSuperior.tsx` (toolbar: título "Problema" + subtítulo "Versão", `SegmentedControl` de modo, `StatusChip`, `BotaoComoUsar`), `BarraLateral.tsx`, `ExecucaoView.tsx`, `Banner.tsx`, `PainelLateral.tsx`, `ThreadsList.tsx`, `GrupoCoffman.tsx`, `ControlesView.tsx`, `ExplicacaoCard.tsx`, `BotaoComoUsar.tsx`, `StatusChip.tsx`, `useAtalhos.ts`, `src/modules/app/store.ts`
- Modify: `SyncLabWin/src/App.tsx`
- Test: `SyncLabWin/tests/telas/atalhos.test.ts`, `banner.test.ts`

**Interfaces:**
- Consumes: Tasks 3–5.
- Produces: `useAppStore` `{ versao: VersaoId; modo: 'real'|'simulacao'; setVersao; setModo }` (modo persistido em `localStorage['modoExecucao']`, padrão `'real'`); `textoBanner(s: Snapshot, problema: ProblemaId): { texto, icone, cor } | null` (strings idênticas a `Banner` em `Views.swift`); `useAtalhos(handlers)` ignora eventos cujo alvo é `input`/`textarea`.
- Nesta task o modo `'real'` mostra a mesma `ExecucaoView` da simulação com um aviso "Execução real disponível na próxima versão" no lugar do botão Rodar (substituído na Task 10).

- [ ] **Step 1: Testes.** `banner.test.ts`: deadlock com ciclo [0,1,2,3,4] → `"DEADLOCK: espera circular F0 → F1 → F2 → F3 → F4 → F0"`; PC concluído com `perdidas=2,count=2` → texto "Terminou, mas count = 2 (deveria ser 0): 2 atualização(ões) perdida(s)." e cor laranja. `atalhos.test.ts` (Review Focus 4): `keydown ' '` com alvo `input` não chama `alternarTocar`; com alvo `body` chama; `ArrowRight` idem; `Ctrl+Enter` chama `rodarC`.
- [ ] **Step 2:** FAIL → implementar copiando estrutura, espaçamentos e textos de `ContentView`, `ExecucaoView`, `Banner`, `PainelLateral`, `ThreadsList`, `GrupoCoffman`, `ControlesView`, `ExplicacaoCard`, `BotaoComoUsar`, `StatusChip` → PASS. Área central com altura fixa 460 px; log rola até o passo atual; troca de versão recria a store (equivalente ao `.id(...)`).
- [ ] **Step 3:** `npm run dev`: comparar lado a lado com `cd SyncLab && swift run` nas 8 versões (sem os desenhos centrais ainda).
- [ ] **Step 4:** Commit `feat(win): main layout, side panels and controls`.

### Task 7: Visualizações dos três problemas

**Files:**
- Create: `SyncLabWin/src/modules/telas/problemas/MesaView.tsx`, `GarfoView.tsx`, `FilosofoView.tsx`, `SetaEspera.tsx`, `LegendaFilosofos.tsx`, `BufferView.tsx`, `RecursoView.tsx`, `AtorAgora.tsx`, `FaixaPapel.tsx`
- Test: `SyncLabWin/tests/telas/mesa.test.ts`

**Interfaces:**
- Consumes: `Snapshot`, store da Task 4, tokens da Task 5.
- Produces: `posicaoGarfo(g: number, dono: number|null, raio: number): {x, y}` e `posicaoFilosofo(i, raio)` puros (mesma trigonometria de `MesaView`), usados pelo SVG.

- [ ] **Step 1:** Teste: `posicaoGarfo` livre fica entre os dois filósofos; com dono fica mais perto do dono; valores batem com a fórmula de `Views.swift` para `i=0..4`. FAIL → implementar → PASS.
- [ ] **Step 2:** Implementar os componentes com SVG/CSS replicando `Views.swift:270-730` (cores por fase, setas tracejadas e vermelhas grossas no ciclo, 🍝N, `in ↓`/`out ↑`, `count` vermelho quando diverge, ⏳N, fila de espera, `reg=`). Transição CSS ~350 ms em posições/cores.
- [ ] **Step 3:** Comparar lado a lado com o app Swift (deadlock, garçom, PC quebrada, LE prioridade leitor).
- [ ] **Step 4:** Commit `feat(win): philosophers table, buffer and resource views`.

### Task 8: Zip para Windows (marco 1)

**Files:**
- Create: `SyncLabWin/electron-builder.yml`, `SyncLabWin/scripts/zip-win.mjs`, `SyncLabWin/LEIA-ME.txt`, `SyncLabWin/build/icon.png`
- Modify: `SyncLabWin/package.json` (script `dist:win` = `npm run build && electron-builder --win dir --x64 && node scripts/zip-win.mjs`)

**Interfaces:**
- Produces: `SyncLabWin/dist/SyncLab-Windows.zip` contendo `SyncLab/` (conteúdo de `win-unpacked`) + `LEIA-ME.txt`. `extraResources: resources/bin → bin` (vazio por enquanto).

- [ ] **Step 1:** `electron-builder.yml`: `appId: br.synclab.app`, `productName: SyncLab`, `win.target: dir`. Se o build no Mac pedir Wine, definir `win.signAndEditExecutable: false` e seguir.
- [ ] **Step 2:** `LEIA-ME.txt` (PT-BR, curto): descompactar, abrir `SyncLab\SyncLab.exe`; aviso do SmartScreen → "Mais informações" → "Executar assim mesmo".
- [ ] **Step 3:** `npm run dist:win` → zip gerado; `unzip -l` mostra `SyncLab/SyncLab.exe` e `LEIA-ME.txt`; `file SyncLab.exe` diz `PE32+ executable ... x86-64`.
- [ ] **Step 4:** Commit `build(win): package Windows zip`. Entregar o zip ao usuário para o primeiro teste no notebook.

### Task 9: Programas C no Windows + executor no main

**Files:**
- Modify: `include/trace.h` (constructor), `Makefile` (alvo `win`)
- Create: `SyncLabWin/electron/executorC.ts`, `SyncLabWin/electron/linhas.ts`, `SyncLabWin/scripts/copiar-bin.mjs`
- Modify: `SyncLabWin/electron/main.ts`, `SyncLabWin/electron/preload.ts`
- Test: `SyncLabWin/tests/electron/linhas.test.ts`, `executorC.test.ts`

**Interfaces:**
- Produces:
  - `trace.h`: `__attribute__((constructor)) static void synclab_trace_init(void)` → se `SYNCLAB_TRACE` ligado, `setvbuf(stdout, NULL, _IONBF, 0)`.
  - `make win` → `bin/win/<binario>.exe` com `x86_64-w64-mingw32-gcc -Wall -O2 -static -Iinclude ... -lpthread`.
  - `class DivisorLinhas { push(chunk: Buffer): string[]; flush(): string[] }` — decodifica UTF-8 com `StringDecoder`, remove `\r`, devolve linhas completas.
  - `rodarBinario(caminho: string, env: NodeJS.ProcessEnv, aoLinha: (l: string) => void, aoFim: (codigo: number|null) => void): { parar(): void }` — `spawn(caminho, [], { shell: false, windowsHide: true })`, stdout e stderr pelo mesmo `DivisorLinhas` de cada stream.
  - `caminhoBinario(binario: string): string` — empacotado: `process.resourcesPath/bin/<binario>.exe`; dev Windows: `../bin/win/<binario>.exe`; dev Mac: `../bin/<binario>`.
  - IPC (preload `window.synclab`): `rodarC(versao: VersaoId): void`, `pararC(): void`, `onLinha(cb: (l: string) => void): () => void`, `onFim(cb: (codigo: number|null) => void): () => void`, `onErro(cb: (msg: string) => void): () => void`. Um processo por vez; `rodarC` com um vivo mata o anterior antes; `before-quit`/`window-all-closed` matam o vivo.
  - Linha recebida com prefixo `@@ ` é repassada igual; a classificação fica no renderer (Task 10).

- [ ] **Step 1: Testes.** `linhas.test.ts` (Review Focus 3): `"comendo é\r\nok"` partido em `Buffer` no meio do `é` → `["comendo é"]` e depois `flush()` → `["ok"]`. `executorC.test.ts` (Review Focus 1 e 2): copiar `bin/jf_deadlock` para uma pasta temporária `Área de Trabalho/x y/` e rodar com `SYNCLAB_TRACE=1` → recebe linhas `@@ ` **antes** do fim (prova o unbuffer) e linha com `DEADLOCK DETECTADO`; rodar `jf_garcom`, chamar `parar()` em 200 ms → `aoFim` chega e `process.kill(pid, 0)` lança (processo morto).
- [ ] **Step 2:** `brew install mingw-w64`; editar `trace.h` e `Makefile`; `make && make win` → 8 `.exe`; `file bin/win/*.exe` = PE32+ x86-64; `x86_64-w64-mingw32-objdump -p bin/win/jf_garcom.exe | grep "DLL Name"` lista só DLLs do sistema (sem `libwinpthread`). `tests/run_tests.sh` continua passando.
- [ ] **Step 3:** FAIL → implementar `linhas.ts`, `executorC.ts`, IPC → PASS.
- [ ] **Step 4:** `copiar-bin.mjs` copia `../bin/win/*.exe` para `resources/bin/`; `dist:win` passa a chamar `make -C .. win && node scripts/copiar-bin.mjs` antes do builder.
- [ ] **Step 5:** Commit `feat(win): cross-compile C demos and run them from Electron main`.

### Task 10: Trace real e telas do modo real

**Files:**
- Create: `SyncLabWin/src/modules/engine/traceReal.ts`, `SyncLabWin/src/modules/execucao-real/store.ts`, `SyncLabWin/src/modules/telas/BotaoRodarC.tsx`, `AvisoExecucaoReal.tsx`, `ConsoleC.tsx`, `SyncLabWin/src/types/synclab.d.ts`
- Create (fixtures): `SyncLabWin/tests/fixtures/real/<binario>.txt` (saída capturada de `SYNCLAB_TRACE=1 ./bin/<binario>` no Mac, stdout+stderr)
- Modify: `ExecucaoView.tsx`, `PainelLateral.tsx`, `ControlesView.tsx`, `StatusChip.tsx` (remover o aviso provisório da Task 6)
- Test: `SyncLabWin/tests/engine/traceReal.test.ts`, `tests/execucao-real/store.test.ts`

**Interfaces:**
- Consumes: `window.synclab` (Task 9), store de simulação (Task 4).
- Produces: `class TraceReal { constructor(v: VersaoId); processar(linha: string): void; finalizar(deadlock: boolean, saida: string): void; get passos(): Snapshot[] }` (tradução de `TraceReal.swift`); `classificar(texto: string): 'normal'|'sucesso'|'erro'` (regras de `ExecutorC.adicionar`); `createExecutorStore(versao)` com `{ linhas: {id, texto, tipo}[], rodando, codigoSaida, inicio, fim, execucoes, eventos, sim }` e `rodar()`, `parar()`, `duracao()`. Ao `rodar()`, assina `onLinha/onFim` e cancela a assinatura ao terminar ou ao descartar a store (troca de versão/modo).

- [ ] **Step 1: Testes.** `traceReal.test.ts` (porte de `ExecutorCTests.swift` usando as fixtures capturadas): `pc_corrigida` tem linha `TOTAL_CONSUMIDO=80000`; `jf_garcom` → último passo `concluido`, todas as threads com `regs.refeicoes === 5`, algum passo com `semDono[0] !== null`; `jf_deadlock` → último passo deadlock com `ciclo.length === 5`. `store.test.ts` (Review Focus 1): com `window.synclab` falso, descartar a store e emitir `onLinha` não altera `linhas`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** `npm run dev` no Mac: modo real nas 8 versões roda os binários nativos e anima; "Parar" no deadlock encerra.
- [ ] **Step 4:** `npm run dist:win` → zip v2. Commit `feat(win): real C execution mode`.

### Task 11: Acabamento e roteiro de teste

**Files:**
- Create: `SyncLabWin/ROTEIRO_TESTE_WINDOWS.md`, `SyncLabWin/README.md`
- Modify: componentes onde a comparação lado a lado apontar diferença

- [ ] **Step 1:** Comparar app Swift × Electron em claro e escuro, nas 8 versões e nos 2 modos; corrigir diferenças de espaçamento, cor, texto e tooltip.
- [ ] **Step 2:** `ROTEIRO_TESTE_WINDOWS.md`: checklist curta para o notebook (abrir, Simulação de cada versão, Execução real de cada versão, deadlock + Parar, trocar de versão com processo rodando, fechar a janela e conferir no Gerenciador de Tarefas que nenhum `jf_*.exe` ficou).
- [ ] **Step 3:** `npm run typecheck && npm run lint && npm test && (cd ../SyncLab && swift test)` → tudo verde. `npm run dist:win` → zip final.
- [ ] **Step 4:** Commit `docs(win): Windows test checklist and README`.
