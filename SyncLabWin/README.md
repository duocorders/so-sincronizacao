# SyncLab para Windows

Versão desktop (Electron) do SyncLab, com o mesmo layout do app de Mac em `../SyncLab`.
Roda os programas C (compilados para Windows e embutidos no app), grava os eventos `@@` do trace
e reproduz na tela o que cada thread fez.

## Entrega para o professor

```bash
npm install
npm run dist:win
```

Gera `dist/SyncLab-Windows.zip` (pasta `SyncLab/` + `LEIA-ME.txt`). Precisa do mingw-w64
(`brew install mingw-w64`) para compilar os `.exe` com `make win` na raiz do repositório.

## Desenvolvimento

Precisa do Node.js 22.12 ou mais novo. Rode `npm install` antes do primeiro comando.

```bash
npm run dev        # abre o app (no Mac usa os binários nativos de ../bin)
npm test           # Vitest: leitor do trace, reprodução, atalhos, executor
npm run typecheck
npm run lint
```

`tests/fixtures/real/*.txt` são saídas reais dos programas C (`SYNCLAB_TRACE=1 ./bin/<programa>`),
usadas para testar o leitor do trace.

## Estrutura

- `electron/` — processo main: janela, IPC e execução dos binários C (`executorC.ts`).
- `src/modules/engine` — estado, textos e leitor do trace (TS puro, tradução de `TraceReal.swift`).
- `src/modules/reproducao`, `src/modules/execucao-real` — stores (Zustand).
- `src/modules/telas` — componentes com os mesmos nomes dos structs de `Views.swift`.
- `src/shared` — tokens de tema e componentes base.

Teste manual no Windows: `ROTEIRO_TESTE_WINDOWS.md`.
