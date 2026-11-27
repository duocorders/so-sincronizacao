# 🔄 so-sincronizacao

**Sincronização de processos em C com pthreads**, com os três problemas clássicos implementados de duas formas: a versão que **mostra o bug** e a versão que **corrige**. Junto vem o **SyncLab**, um app que roda os programas C com threads reais e reproduz na tela o que cada thread fez. Ele existe em duas versões: **macOS (SwiftUI)** e **Windows (Electron + React)**.

| Problema | Versões | O que mostra |
|---|---|---|
| 🍝 **Jantar dos Filósofos** | `deadlock`, `deadlock_grafo`, `garcom`, `ordenacao_recursos` | Deadlock, grafo de espera e duas formas de evitá-lo |
| 📦 **Produtor-Consumidor** | `quebrada`, `corrigida` | Race condition em `count++` e a correção com mutex + variáveis de condição |
| 📖 **Leitores-Escritores** | `prioridade_leitor`, `prioridade_escritor` | Exclusão mútua e inanição (starvation) |

---

## Sumário

- [Requisitos](#requisitos)
- [Estrutura do repositório](#estrutura-do-repositório)
- [1. Programas em C](#1-programas-em-c)
- [2. SyncLab para macOS (Swift)](#2-synclab-para-macos-swift)
- [3. SyncLab para Windows (Electron + React)](#3-synclab-para-windows-electron--react)
- [Testes](#testes)
- [Documentação de estudo](#documentação-de-estudo)

---

## Requisitos

| Para rodar… | Precisa de |
|---|---|
| Programas em C | `gcc` (ou `clang`) e `make`, no macOS ou no Linux |
| SyncLab macOS | macOS 14+ e Swift 6 (vem com o Xcode ou com as Command Line Tools) |
| SyncLab Windows (desenvolver/gerar) | Node.js 20+ e npm; para gerar o `.exe`, também o `mingw-w64` (`brew install mingw-w64`) |
| SyncLab Windows (só usar) | Windows 10 ou 11, 64 bits. **Não precisa instalar nada.** |

---

## Estrutura do repositório

```
so-sincronizacao/
├── produtor_consumidor/    versao_quebrada.c, versao_corrigida.c
├── leitores_escritores/    prioridade_leitor.c, prioridade_escritor.c
├── jantar_filosofos/       versao_deadlock.c, versao_deadlock_grafo.c,
│                           versao_garcom.c, versao_ordenacao_recursos.c
├── include/                sem_compat.h, barrier_compat.h (compatibilidade macOS), trace.h (eventos p/ o app)
├── bin/                    binários compilados (gerados pelo make)
├── tests/                  testes automatizados dos programas C
├── bench/                  benchmark + gráficos
├── SyncLab/                app macOS em SwiftUI
├── SyncLabWin/             app Windows em Electron + React + TypeScript
└── *.md                    guias de estudo e roteiros de apresentação
```

---

## 1. Programas em C

### Compilar tudo

```bash
make
```

Os binários vão para `bin/`.

### Rodar cada versão

| Comando | Programa | Resultado esperado |
|---|---|---|
| `make run-pc-quebrada` | Produtor-Consumidor sem proteção | ❌ Contagem final errada (atualizações perdidas) |
| `make run-pc-corrigida` | Produtor-Consumidor com mutex + cond | ✅ Tudo que foi produzido é consumido |
| `make run-le-leitor` | Leitores-Escritores, prioridade leitor | ✅ Sem violação; escritores podem esperar muito |
| `make run-le-escritor` | Leitores-Escritores, prioridade escritor | ✅ Sem violação; escritores passam na frente |
| `make run-jf-deadlock` | Filósofos: esquerdo e depois direito | ❌ Deadlock sempre (detectado e encerrado) |
| `make run-jf-deadlock-grafo` | Filósofos com detecção por grafo de espera | ❌ Detecta o ciclo de espera quando ele surge |
| `make run-jf-garcom` | Filósofos com garçom (N−1 vagas) | ✅ Nunca trava |
| `make run-jf-ordenacao` | Filósofos com ordem global dos garfos | ✅ Nunca trava |

Também dá para chamar o binário direto:

```bash
./bin/jf_garcom
```

> 💡 **Trace para o SyncLab:** com `SYNCLAB_TRACE=1`, cada programa imprime eventos `@@ …` no stderr, que os apps usam para reproduzir a execução. Sem a variável, a saída é a normal.
>
> ```bash
> SYNCLAB_TRACE=1 ./bin/jf_deadlock
> ```

### Outras tarefas do Makefile

| Comando | O que faz |
|---|---|
| `make test` | Compila e roda os testes de corretude (`tests/run_tests.sh`) |
| `make tsan` | Compila as versões corrigidas com ThreadSanitizer e verifica que não há data race |
| `make bench` | Roda o benchmark e gera os gráficos (precisa de `python3` + `matplotlib`) |
| `make win` | Compila os programas para Windows (`bin/win/*.exe`, estáticos) com mingw-w64 |
| `make clean` | Apaga `bin/` e os resultados do benchmark |

> **Por que existem `sem_compat.h` e `barrier_compat.h`?** No macOS, `sem_init()` não funciona (retorna `ENOSYS`) e `pthread_barrier_t` não existe. Esses headers implementam os dois com mutex + variável de condição. No Linux e no Windows (MinGW), usam a implementação nativa.

---

## 2. SyncLab para macOS (Swift)

App SwiftUI que **roda o programa C de verdade** (com `make` antes, para recompilar se o `.c` mudou), grava os eventos `@@` que cada thread emite e depois **reproduz a execução** na tela. Dá para pausar, voltar e avançar evento por evento. Nada é simulado: a ordem dos eventos é a que o sistema operacional escolheu, e rodando de novo ela pode mudar.

### Rodar

```bash
cd SyncLab && swift run
```

Para abrir no Xcode:

```bash
open SyncLab/Package.swift
```

Escolha o esquema **SyncLab** e aperte ⌘R.

> Se o app não achar os binários (por exemplo, rodando de outro lugar), aponte para a raiz do repositório:
>
> ```bash
> SYNCLAB_ROOT=/caminho/para/so-sincronizacao swift run
> ```

### Testes

```bash
cd SyncLab && swift test
```

Para entender cada botão da tela, veja o [GUIA_TELA_SYNCLAB.md](GUIA_TELA_SYNCLAB.md).

---

## 3. SyncLab para Windows (Electron + React)

Versão desktop para Windows, com **o mesmo layout e os mesmos componentes** do app de Mac. Os programas C vão compilados para Windows **dentro do app**: o professor não precisa de compilador. A diferença para o Mac é que o app Windows não recompila (não roda `make`); ele usa os `.exe` gerados com `make win`.

### Usar no Windows (quem só vai abrir o app)

1. Baixe o `SyncLab-Windows.zip` e extraia (botão direito → **Extrair tudo**).
2. Abra a pasta `SyncLab` e dê dois cliques em **`SyncLab.exe`**.
3. Se aparecer *"O Windows protegeu o computador"*, clique em **Mais informações → Executar assim mesmo**. O aviso aparece porque o app não é assinado digitalmente.

### Rodar em desenvolvimento (macOS)

```bash
cd SyncLabWin
npm install
npm run dev
```

No Mac, o app roda os binários nativos de `bin/` (rode `make` antes).

Para abrir a versão de produção, sem o servidor de desenvolvimento:

```bash
cd SyncLabWin
npm run build
./node_modules/.bin/electron .
```

### Gerar o zip para Windows

```bash
cd SyncLabWin
npm run dist:win
```

Esse comando compila os `.exe` (`make win`), empacota o app e gera **`SyncLabWin/dist/SyncLab-Windows.zip`**, com a pasta `SyncLab/` e um `LEIA-ME.txt`. Precisa do `mingw-w64` instalado.

### Comandos úteis

| Comando (em `SyncLabWin/`) | O que faz |
|---|---|
| `npm run dev` | Abre o app com recarga automática |
| `npm test` | Testes (Vitest): leitor do trace, reprodução, atalhos e executor de processos |
| `npm run typecheck` | Checagem de tipos (TypeScript strict) |
| `npm run lint` | ESLint |
| `npm run dist:win` | Gera o zip para Windows |

Para testar no Windows antes de entregar, siga o [SyncLabWin/ROTEIRO_TESTE_WINDOWS.md](SyncLabWin/ROTEIRO_TESTE_WINDOWS.md). Detalhes técnicos estão em [SyncLabWin/README.md](SyncLabWin/README.md).

---

## Testes

| Parte | Comando | Cobre |
|---|---|---|
| C | `make test` | Corretude das versões corrigidas e falha esperada nas versões com bug |
| C | `make tsan` | Ausência de data race nas versões corrigidas |
| Swift | `cd SyncLab && swift test` | Leitor do trace, grafo de espera e execução dos binários reais |
| Electron | `cd SyncLabWin && npm test` | Leitor do trace, reprodução, atalhos e execução dos processos |

---

## Documentação de estudo

| Documento | Para quê |
|---|---|
| [ROTEIRO_ESTUDO.md](ROTEIRO_ESTUDO.md) | Estudar cada algoritmo: problema → código → erro → acerto → tela |
| [GUIA_CENARIOS.md](GUIA_CENARIOS.md) | O que acontece em cada execução e o que aparece na tela |
| [GUIA_TELA_SYNCLAB.md](GUIA_TELA_SYNCLAB.md) | O que é cada elemento da tela do SyncLab |
| [APRESENTACAO.md](APRESENTACAO.md) | Roteiro da apresentação (~10 min) |
| [ROTEIRO_FALA.md](ROTEIRO_FALA.md) | Fala cronometrada com os comandos para rodar |

---

Licença: veja [LICENSE](LICENSE).
