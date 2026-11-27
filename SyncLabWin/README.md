# SyncLab para Windows

Versão desktop (Electron) do SyncLab, com o mesmo layout do app de Mac em `../SyncLab`.
Tem os dois modos: **Simulação passo a passo** (motor traduzido 1:1 do Swift, mesma semente → mesma execução)
e **Execução real (C)** (roda os programas C compilados para Windows e anima o trace).

## Entrega para o professor

```bash
npm install
npm run dist:win
```

Gera `dist/SyncLab-Windows.zip` (pasta `SyncLab/` + `LEIA-ME.txt`). Precisa do mingw-w64
(`brew install mingw-w64`) para compilar os `.exe` com `make win` na raiz do repositório.

## Desenvolvimento

```bash
npm run dev        # abre o app (no Mac usa os binários nativos de ../bin)
npm test           # Vitest: paridade com o Swift, trace real, stores, executor
npm run typecheck
npm run lint
```

As fixtures de paridade em `tests/fixtures/*.json` vêm do app Swift:

```bash
cd ../SyncLab && SYNCLAB_EXPORT_FIXTURES=$PWD/../SyncLabWin/tests/fixtures swift test --filter exportFixtures
```

## Estrutura

- `electron/` — processo main: janela, IPC e execução dos binários C (`executorC.ts`).
- `src/modules/engine` — motor, cenários, textos e parser do trace (TS puro).
- `src/modules/simulacao`, `src/modules/execucao-real` — stores (Zustand).
- `src/modules/telas` — componentes com os mesmos nomes dos structs de `Views.swift`.
- `src/shared` — tokens de tema e componentes base.

Teste manual no Windows: `ROTEIRO_TESTE_WINDOWS.md`.
