# Guia da tela do SyncLab — o que é cada coisa e por quê

Use junto com `ROTEIRO_FALA.md`. Cada item: **o que é** → **por que existe** → 🗣 frase pronta.

---

## 1. Barra superior (toolbar)

| Elemento | O que faz | Por quê |
|---|---|---|
| **Execução real / Simulação** (seletor) | *Real*: roda o binário C de verdade, com pthreads, grava um trace (`include/trace.h`) e anima. *Simulação*: o app reproduz o algoritmo instrução por instrução. | O real prova que é código C de verdade no SO; a simulação deixa controlar a intercalação para *mostrar* a race condition, que no real é rápida demais para ver. |
| **Chip de status** | Mostra o estado: rodando, terminou OK, deadlock, erro. | Resumo do resultado sem ler o log. |
| **Como usar** | Popover com passo a passo e legenda dos botões. | Ajuda para quem nunca viu o app. |

🗣 "Tenho dois modos: execução real, que roda o próprio programa C com threads do sistema operacional, e simulação, em que eu controlo o escalonador para mostrar exatamente onde a sincronização falha."

## 2. Barra lateral

- 3 problemas, cada um com suas versões. **Ícone vermelho** = versão que mostra o problema; **verde** = solução.
- Passar o mouse mostra um resumo.

🗣 "Vermelho é o bug, verde é a correção."

## 3. Cards de explicação

- **Como funciona**: o algoritmo em 3 frases.
- **Resultado esperado**: o que *deve* acontecer — falo isso *antes* de rodar, depois mostro que aconteceu.
- **O que observar**: onde olhar na tela.

## 4. Área central (visual de cada problema)

**Jantar dos Filósofos (mesa)**
- Cores: azul pensando, laranja com fome, verde comendo, **vermelho bloqueado**.
- Garfo perto de um filósofo = com ele; no meio = livre.
- Seta tracejada A → B = A espera garfo que B segura. **Setas vermelhas grossas = ciclo = deadlock.**
- 🍝N = refeições feitas.
- **Condições de Coffman**: as 4 (exclusão mútua, posse e espera, não preempção, espera circular). Nas soluções aparece "quebrada pela solução" na condição eliminada (espera circular).

🗣 "Quando as setas fecham um círculo, é a espera circular: prova de deadlock. O garçom e a ordenação quebram essa condição."

**Produtor-Consumidor (buffer)**
- Caixas verdes = posições com item. `in ↓` = onde entra o próximo; `out ↑` = de onde sai.
- `count` deve ser igual às posições ocupadas. **Fica vermelho se divergir = race condition.**
- Na lista de threads, `reg=…` = valor que a thread leu e ainda vai escrever.

🗣 "Olhem o reg: as duas threads leram count=3, as duas vão escrever 4. Um incremento sumiu — é o `count++` sendo ler, somar, escrever."

**Leitores-Escritores (recurso)**
- Caixa do dado: azul = leitores lendo, roxo = escritor escrevendo.
- Fila de espera = quem está bloqueado agora.
- ⏳N = passos que a thread ficou bloqueada → mostra **inanição**.

🗣 "Nunca há leitor e escritor juntos. Mas na prioridade leitor o ⏳ dos escritores cresce: é starvation."

## 5. Painel lateral direito
- **Lista de threads**: estado de cada uma.
- **Log de passos** (`#i texto`): cada passo é UMA instrução atômica de UMA thread, com a linha de C que acabou de rodar.
- **Console C** (modo real): a saída do `printf` do programa.

## 6. Barra de controles (agora com rótulo em cada botão)

| Botão / controle | O que faz | Atalho |
|---|---|---|
| **Reiniciar** | Volta ao passo 0, nenhuma thread executou | — |
| **Voltar** | Desfaz o último passo | ← |
| **Executar / Pausar** | Avança sozinho na velocidade escolhida | espaço |
| **Avançar** | Executa UMA instrução atômica de UMA thread | → |
| **Fim** | Pula para o resultado final | — |
| **Passo** (slider) + `i/N` | Vai a qualquer ponto da execução | — |
| **Velocidade** (🐢–🐇) | Ritmo do modo Executar | — |
| **Semente** (simulação) | Define a ordem do escalonador. Mesma semente = mesma execução (reprodutível) | Enter |
| **Nova execução** (simulação) | Sorteia outra semente = outra intercalação | — |
| **Rodar programa C / Rodar de novo** (real) | Roda o binário com threads reais e anima o trace | ⌘↩ |
| **Parar** (real) | Mata o processo (ex.: no deadlock, que nunca termina) | — |

🗣 "A semente é o que torna o não determinismo reproduzível: com a mesma semente eu repito exatamente a mesma intercalação que causou o bug."

---

## Resultados verificados (25/11/2026)

| Programa | Resultado |
|---|---|
| `pc_quebrada` | Totais errados e diferentes a cada execução (race condition) |
| `pc_corrigida` | 80000 produzidos = 80000 consumidos, somas iguais, count final 0 |
| `le_prioridade_leitor` | Dado final 9/9; espera média do escritor ≈ 30 ms |
| `le_prioridade_escritor` | Dado final 9/9; escritor ≈ 24 ms, leitor ≈ 43 ms (inverteu quem espera) |
| `jf_deadlock` | Trava; mostra a cadeia circular |
| `jf_deadlock_grafo` | Detecta o ciclo no grafo de espera |
| `jf_ordenacao` / `jf_garcom` | Os 5 filósofos comem 5 vezes, sem deadlock |

- `make test`: **26/26 OK** (inclui controle negativo: as versões com deadlock *precisam* travar).
- `make tsan`: ThreadSanitizer **sem nenhum data race** nas versões corrigidas.
- `swift test` (SyncLab): **9/9 OK**, incluindo rodar o binário C real e animar o ciclo do deadlock.

Números de tempo variam entre execuções — isso é esperado.
