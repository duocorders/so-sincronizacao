# 🔄 so-sincronizacao

**Sincronização de processos em C com pthreads**, com os três problemas clássicos implementados de duas formas: a versão que **mostra o bug** e a versão que **corrige**. Junto vem o **SyncLab**, um app que roda os programas C com threads reais e reproduz na tela o que cada thread fez. Ele existe em duas versões: **macOS (SwiftUI)** e **Windows (Electron + React)**.

| Problema | Versões | O que mostra |
|---|---|---|
| 🍝 **Jantar dos Filósofos** | `deadlock`, `deadlock_grafo`, `garcom`, `ordenacao_recursos` | Deadlock, grafo de espera e duas formas de evitá-lo |
| 📦 **Produtor-Consumidor** | `quebrada`, `corrigida` | Race condition em `count++` e a correção com mutex + variáveis de condição |
| 📖 **Leitores-Escritores** | `prioridade_leitor`, `prioridade_escritor` | Exclusão mútua e inanição (starvation) |

---

## Por onde começar

| Quero… | No Mac | No Windows |
|---|---|---|
| Abrir a **interface** | [2. Interface no Mac](#2-interface-no-mac) | [3. Interface no Windows](#3-interface-no-windows) (não instala nada) |
| Rodar só os **programas em C** | [1.1 No Mac ou no Linux](#11-no-mac-ou-no-linux) | [1.2 No Windows](#12-no-windows) |
| **Gerar o zip** do app Windows | [4. Gerar o zip para Windows](#4-gerar-o-zip-para-windows) | – |

Para tudo, menos abrir o app Windows pelo zip, baixe o repositório primeiro:

```bash
git clone https://github.com/duocorders/so-sincronizacao.git
cd so-sincronizacao
```

Os comandos abaixo partem sempre dessa pasta.

---

## 1. Programas em C

### 1.1 No Mac ou no Linux

**Passo 1. Instale o compilador**, se ainda não tiver.

No Mac:

```bash
xcode-select --install
```

No Linux (Ubuntu/Debian):

```bash
sudo apt install build-essential
```

**Passo 2. Compile tudo:**

```bash
make -B
```

> **Por que `-B`?** Os binários que vêm em `bin/` são de Mac com Apple Silicon. O `-B` recompila todos para a sua máquina; só `make` poderia responder "Nothing to be done". Depois da primeira vez, `make` basta.

**Passo 3. Rode a versão que quiser:**

| Comando | Programa | O que deve acontecer |
|---|---|---|
| `make run-pc-quebrada` | Produtor-Consumidor sem proteção | ❌ Os totais não batem, e mudam a cada execução |
| `make run-pc-corrigida` | Produtor-Consumidor com mutex + cond | ✅ 80.000 produzidos e 80.000 consumidos |
| `make run-le-leitor` | Leitores-Escritores, prioridade leitor | ✅ Sem conflito; escritores podem esperar mais |
| `make run-le-escritor` | Leitores-Escritores, prioridade escritor | ✅ Sem conflito; escritores passam na frente |
| `make run-jf-deadlock` | Filósofos, deadlock | ❌ Trava; depois de uns 4 s imprime "DEADLOCK DETECTADO" e encerra |
| `make run-jf-deadlock-grafo` | Filósofos, detecção por grafo | ❌ Trava; acha o ciclo na hora e imprime a cadeia |
| `make run-jf-garcom` | Filósofos com garçom (N−1 vagas) | ✅ Cada um come 5 vezes |
| `make run-jf-ordenacao` | Filósofos com ordem global dos garfos | ✅ Cada um come 5 vezes |

> **`make: *** [run-jf-deadlock] Error 1` é esperado.** Os dois programas de deadlock saem com código 1 de propósito, para avisar que travaram.

Também dá para chamar o binário direto, por exemplo `./bin/jf_garcom`.

### 1.2 No Windows

**Opção A: usar os `.exe` prontos (sem instalar nada).** Eles vêm dentro do zip da interface.

1. Baixe e extraia o `SyncLab-Windows.zip` (passos 1 e 2 da [seção 3](#3-interface-no-windows)).
2. Abra a pasta `SyncLab\resources\bin`.
3. Clique na barra de endereço do Explorador, digite `powershell` e aperte Enter.
4. Ative os acentos e rode um programa:

```powershell
chcp 65001
.\jf_garcom.exe
```

Os programas são `pc_quebrada.exe`, `pc_corrigida.exe`, `le_prioridade_leitor.exe`, `le_prioridade_escritor.exe`, `jf_deadlock.exe`, `jf_deadlock_grafo.exe`, `jf_garcom.exe` e `jf_ordenacao.exe`. Não abra com dois cliques: a janela fecha assim que o programa termina.

**Opção B: compilar o código, com o WSL (Linux dentro do Windows).**

1. Abra o PowerShell como administrador, rode o comando abaixo e reinicie o computador:

```powershell
wsl --install
```

2. Abra o **Ubuntu** pelo menu Iniciar e instale as ferramentas:

```bash
sudo apt update && sudo apt install -y build-essential git
```

3. No Ubuntu, baixe o repositório (comandos em [Por onde começar](#por-onde-começar)) e siga os passos 2 e 3 da [seção 1.1](#11-no-mac-ou-no-linux).

### 1.3 Outros comandos

| Comando | O que faz |
|---|---|
| `make test` | Roda os testes de corretude |
| `make tsan` | Verifica com o ThreadSanitizer que as versões corrigidas não têm data race |
| `make bench` | Roda o benchmark e gera os gráficos (precisa de `python3` e `matplotlib`) |
| `make win` | Compila os `.exe` para Windows em `bin/win/`, a partir do Mac (precisa do `mingw-w64`) |
| `make clean` | Apaga `bin/` e os resultados do benchmark |

Para ver os eventos que a interface usa, ligue o trace: `SYNCLAB_TRACE=1 ./bin/jf_garcom`.

---

## 2. Interface no Mac

App nativo em SwiftUI, na pasta `SyncLab/`.

**Você precisa de:** macOS 14 ou mais novo e Xcode 16 ou mais novo.

**Passo 1. Recompile os programas C para o seu Mac** (só na primeira vez):

```bash
make -B
```

**Passo 2. Abra o app:**

```bash
cd SyncLab
swift run
```

Na primeira vez ele compila o app, o que leva um pouco. Depois a janela do SyncLab abre. Para fechar, feche a janela e aperte Ctrl+C no terminal.

**Pelo Xcode:** rode `open SyncLab/Package.swift`, escolha o esquema **SyncLab** e aperte ⌘R.

Para usar, veja [Como usar a interface](#5-como-usar-a-interface).

---

## 3. Interface no Windows

App em Electron + React, na pasta `SyncLabWin/`, com a mesma tela do app de Mac.

**Você precisa de:** Windows 10 ou 11 de 64 bits. Não precisa instalar nada: os programas C já vão compilados dentro do app.

**Passo 1. Baixe o [SyncLab-Windows.zip](https://github.com/duocorders/so-sincronizacao/releases/latest/download/SyncLab-Windows.zip)** (cerca de 160 MB). Ele fica na [página de Releases](https://github.com/duocorders/so-sincronizacao/releases/latest), e não dentro do repositório, por causa do tamanho. Se preferir, [gere o seu num Mac](#4-gerar-o-zip-para-windows).

**Passo 2. Extraia o zip:** botão direito → **Extrair tudo**. Não abra o app de dentro do zip.

**Passo 3. Abra a pasta `SyncLab` e dê dois cliques em `SyncLab.exe`.**

**Passo 4. Se aparecer "O Windows protegeu o computador"**, clique em **Mais informações** e depois em **Executar assim mesmo**. O aviso aparece porque o app não tem assinatura digital.

Para usar, veja [Como usar a interface](#5-como-usar-a-interface). Para conferir tudo antes de entregar, siga o [roteiro de teste no Windows](SyncLabWin/ROTEIRO_TESTE_WINDOWS.md).

---

## 4. Gerar o zip para Windows

O zip é gerado **num Mac**.

**Você precisa de:** [Node.js](https://nodejs.org) 22.12 ou mais novo e do `mingw-w64`, que compila os programas C para Windows:

```bash
brew install mingw-w64
```

**Gere o zip:**

```bash
cd SyncLabWin
npm install
npm run dist:win
```

O arquivo sai em `SyncLabWin/dist/SyncLab-Windows.zip`.

**Para abrir essa mesma interface no Mac**, durante o desenvolvimento (não precisa do `mingw-w64`):

```bash
make -B
cd SyncLabWin
npm install
npm run dev
```

Mais detalhes em [SyncLabWin/README.md](SyncLabWin/README.md).

---

## 5. Como usar a interface

É igual no Mac e no Windows:

1. Escolha uma versão na barra lateral. Ícone **vermelho** mostra o problema; **verde** é uma solução.
2. Leia no card o que deve acontecer.
3. Clique em **Rodar programa C**. O programa roda com threads reais, e o `printf` aparece em "Saída do programa C".
4. Quando ele termina, a tela reproduz o que cada thread fez. Use os botões para pausar, voltar e avançar.

| Ação | Mac | Windows |
|---|---|---|
| Rodar o programa C | ⌘ + Enter | Ctrl + Enter |
| Reproduzir / pausar | Espaço | Espaço |
| Evento anterior / próximo | ← / → | ← / → |

O que é cada elemento da tela está no [GUIA_TELA_SYNCLAB.md](GUIA_TELA_SYNCLAB.md).

---

## Se algo der errado

| O que aparece | O que fazer |
|---|---|
| `make: Nothing to be done for 'all'` | Os binários já existem. Use `make -B` para recompilar |
| `cannot execute binary file` ou `Bad CPU type` | Os binários são de outra máquina. Rode `make -B` |
| `make: *** [run-jf-deadlock] Error 1` | É o resultado esperado dos dois programas de deadlock |
| `Error: Electron uninstall` no `npm run dev` | Rode `npm install` de novo dentro de `SyncLabWin/` |
| `x86_64-w64-mingw32-gcc: command not found` | Falta o compilador: `brew install mingw-w64` |
| No Windows, "Falha ao executar" ou "Binário não encontrado" | O antivírus pode ter bloqueado ou apagado um `.exe`. Libere a pasta `SyncLab` e extraia o zip de novo |

---

## Estrutura do repositório

```
so-sincronizacao/
├── produtor_consumidor/    versao_quebrada.c, versao_corrigida.c
├── leitores_escritores/    prioridade_leitor.c, prioridade_escritor.c
├── jantar_filosofos/       versao_deadlock.c, versao_deadlock_grafo.c,
│                           versao_garcom.c, versao_ordenacao_recursos.c
├── include/                compatibilidade com o macOS e trace.h (eventos para a interface)
├── bin/                    binários compilados
├── tests/                  testes dos programas C
├── bench/                  benchmark e gráficos
├── SyncLab/                interface para Mac (SwiftUI)
├── SyncLabWin/             interface para Windows (Electron + React + TypeScript)
└── *.md                    guias de estudo e roteiros de apresentação
```

No macOS, `sem_init()` não funciona e `pthread_barrier_t` não existe. Por isso `include/` tem `sem_compat.h` e `barrier_compat.h`, que fazem os dois com mutex e variável de condição. No Linux e no Windows é usada a versão nativa.

---

## Testes

| Parte | Comando |
|---|---|
| Programas em C | `make test` e `make tsan` |
| Interface de Mac | `cd SyncLab && swift test` |
| Interface de Windows | `cd SyncLabWin && npm install && npm test` |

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
