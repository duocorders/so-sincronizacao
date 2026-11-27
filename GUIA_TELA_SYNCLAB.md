# Guia da tela do SyncLab — o que é cada coisa e por quê

Use junto com `ROTEIRO_FALA.md`. Cada item: **o que é** → **por que existe** → 🗣 frase pronta.

O SyncLab tem **um modo só: execução real**. Ele roda o binário C do projeto (threads reais do sistema operacional), lê os eventos que as threads imprimem e mostra na tela o que aconteceu. Nada é simulado.

🗣 "O app não inventa nada: ele roda o meu programa C de verdade e desenha o que as threads fizeram."

---

## 0. Como funciona por baixo

1. Você clica em **Rodar programa C**.
2. O app roda `make bin/<programa>`. Se o `.c` mudou, ele recompila; senão, o make não faz nada.
3. O app roda `./bin/<programa>` com a variável `SYNCLAB_TRACE=1`.
4. Com essa variável, cada thread imprime uma linha a cada coisa importante que faz, por exemplo `@@ PEGA F2 2` ("o filósofo 2 pegou o garfo 2"). Quem imprime é a função `TRACE` em [include/trace.h](include/trace.h).
5. O app separa as linhas `@@` (eventos) do resto (o `printf` normal, que vai para o painel "Saída do programa C").
6. Cada evento vira uma "foto" do estado: quem segura cada garfo, quem está esperando o quê, quem está bloqueado ([TraceReal.swift](SyncLab/Sources/SyncLab/TraceReal.swift)).
7. Quando o programa termina, a tela **reproduz** essas fotos em ordem, como um replay.

Sem `SYNCLAB_TRACE`, os programas não imprimem os eventos, então `make run-*` no terminal continua igual.

---

## 1. Barra superior (toolbar)

| Elemento | O que faz | Por quê |
|---|---|---|
| **Chip de status** | Pronto para rodar · Rodando programa C · Reproduzindo · Evento i/N · Concluído · Deadlock | Resume o resultado sem precisar ler o log |
| **Como usar** | Popover com o passo a passo e a legenda dos botões | Ajuda para quem nunca viu o app |

## 2. Barra lateral

- 3 problemas, cada um com suas versões. **Ícone vermelho** = versão que mostra o problema; **verde** = solução.
- Passar o mouse mostra um resumo.

🗣 "Vermelho é o bug, verde é a correção."

## 3. Cards de explicação

- **Como funciona**: o algoritmo em 3 frases.
- **O que deve acontecer**: fale isso **antes** de rodar e depois mostre que aconteceu.
- **O que observar**: onde olhar na tela.

## 4. Área central (visual de cada problema)

Antes da primeira execução, um aviso cobre a área central com o botão **Rodar programa C**. Enquanto o programa roda, aparece quantos eventos já foram capturados.

**Jantar dos Filósofos (mesa)**
- Cores: azul pensando, laranja com fome, verde comendo, **vermelho bloqueado**.
- Garfo perto de um filósofo = está com ele. Garfo no meio = livre.
- Seta tracejada A → B = A espera um garfo que B segura. **Setas vermelhas grossas = ciclo = deadlock.**
- 🍝N = refeições feitas.
- **Condições de Coffman**: as 4 (exclusão mútua, posse e espera, não preempção, espera circular). Nas soluções, a espera circular aparece riscada com "quebrada pela solução".

🗣 "Quando as setas fecham um círculo, é a espera circular: deadlock. O garçom e a ordenação quebram essa condição."

**Produtor-Consumidor (buffer)**
- Caixas verdes = posições com item. `in ↓` = onde entra o próximo item; `out ↑` = de onde sai o próximo.
- O programa gera centenas de milhares de eventos, então a tela anima só os **primeiros 400**. O resultado completo (80 000 itens) está na **Saída do programa C**.

🗣 "Na versão quebrada os totais saem errados e mudam a cada execução. Essa é a race condition."

**Leitores-Escritores (recurso)**
- Caixa do dado: azul = leitores lendo, roxo = escritor escrevendo.
- Fila de espera = quem está bloqueado agora.
- ⏳N = por quantos eventos a thread ficou bloqueada → mostra a **inanição**.

🗣 "Nunca há leitor e escritor juntos. Mas na prioridade leitor o ⏳ dos escritores cresce: é starvation."

## 5. Painel lateral direito
- **Condições de Coffman** (só filósofos).
- **Evento i de N**: o que aconteceu neste evento, em português, e a linha de C correspondente.
- **Threads**: o estado de cada uma.
- **Saída do programa C**: o `printf` do binário. Mensagens de deadlock em vermelho, de sucesso em verde.
- **Eventos (trace)**: todos os eventos até o atual (`#i texto`).

## 6. Barra de controles

| Botão / controle | O que faz | Atalho |
|---|---|---|
| **Rodar programa C / Rodar de novo** | Compila (se precisar) e roda o binário com threads reais | ⌘↩ |
| **Parar** | Mata o processo | — |
| **Início** | Volta ao primeiro evento | — |
| **Voltar** | Um evento para trás | ← |
| **Reproduzir / Pausar** | Mostra sozinho os eventos, na velocidade escolhida | espaço |
| **Avançar** | Um evento para frente | → |
| **Fim** | Pula para o resultado final | — |
| **Evento** (slider) + `i/N` | Vai a qualquer ponto da execução | — |
| **Velocidade** (🐢–🐇) | Ritmo da reprodução | — |

Os botões de navegação só ficam ativos depois que o programa termina: eles navegam pelo que as threads **já fizeram**.

🗣 "Threads reais são rápidas demais para ver ao vivo. Por isso o app grava o que cada uma fez e me deixa rever com calma. Se eu rodar de novo, a ordem pode mudar, porque quem decide é o sistema operacional."

---

## Resultados verificados

| Programa | Resultado |
|---|---|
| `pc_quebrada` | Totais errados e diferentes a cada execução (race condition) |
| `pc_corrigida` | 80000 produzidos = 80000 consumidos, somas iguais, count final 0 |
| `le_prioridade_leitor` | Dado final 9/9; espera média do escritor ≈ 30 ms |
| `le_prioridade_escritor` | Dado final 9/9; escritor ≈ 24 ms, leitor ≈ 43 ms (inverteu quem espera) |
| `jf_deadlock` | Trava; o monitor acusa deadlock após 4 s e mostra o estado de cada filósofo |
| `jf_deadlock_grafo` | Acha o ciclo no grafo de espera e imprime "Filósofo 0 espera pelo garfo que Filósofo 1 segura" … até voltar ao 0 |
| `jf_ordenacao` / `jf_garcom` | Os 5 filósofos comem 5 vezes, sem deadlock |

- `make test`: **26/26 OK** (inclui o controle negativo: as versões com deadlock *precisam* travar).
- `make tsan`: ThreadSanitizer **sem nenhum data race** nas versões corrigidas.
- `swift test` (SyncLab): roda os binários C reais e confere a leitura do trace.

Números de tempo variam entre execuções, e isso é esperado.
