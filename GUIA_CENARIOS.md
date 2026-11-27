# Guia completo dos cenários do SyncLab

Para explicar ao professor: **o que acontece em cada execução, o que aparece na tela e por quê.**

---

## 0. Como o app funciona por baixo (vale para todos)

### Dois modos
| Modo | O que é | Tamanho |
|---|---|---|
| **Simulação** | O motor ([Engine.swift](SyncLab/Sources/SyncLab/Engine.swift)) transforma cada thread num programa de **instruções atômicas**. A cada passo, um **escalonador aleatório com semente** escolhe UMA thread que pode rodar e executa UMA instrução dela. | Números pequenos para caber na tela (5 filósofos, 2 produtores + 2 consumidores, 4 leitores + 2 escritores). |
| **Execução real** | O app roda o **binário C de verdade** (`bin/...`) com pthreads do macOS. O C imprime eventos `@@ ...` ([include/trace.h](include/trace.h)), o app lê esse *trace* ([TraceReal.swift](SyncLab/Sources/SyncLab/TraceReal.swift)) e anima na mesma tela. | Números do C (ex.: 80 000 itens, 4P+4C, 6 leitores + 3 escritores). |

🗣 "A simulação é para **entender**: eu controlo a ordem das threads e vejo cada instrução. A execução real é para **provar**: são threads do sistema operacional, e a tela só reproduz o que elas fizeram."

### Por que "instrução atômica"?
Uma instrução atômica não pode ser interrompida no meio. Bugs de concorrência acontecem **entre** instruções. Por isso o `count++` da versão quebrada vira 3 instruções (ler, somar, escrever): é exatamente onde o escalonador pode trocar de thread.

### O que o motor modela
| Operação | Equivale em C | Comportamento |
|---|---|---|
| `wait(s)` | `sem_wait` / `pthread_mutex_lock` | Se o valor é 0, a thread **bloqueia** |
| `post(s)` | `sem_post` / `pthread_mutex_unlock` | Incrementa e libera quem espera |
| `condWait` | `pthread_cond_wait` | **Solta o mutex**, dorme na fila da condição; ao acordar, readquire o mutex (são 2 passos) |
| `signal` | `pthread_cond_signal` | Acorda uma thread da fila da condição |
| `await` | barreira / espera ocupada | Fica parado até a condição valer |

### Como ele detecta deadlock
A cada passo o motor verifica:
- **Travado** = nem todas terminaram **e** nenhuma consegue avançar.
- Monta um **grafo de espera**: aresta A → B se A está bloqueada num recurso que B segura.
- **Deadlock** = travado **e** existe ciclo nesse grafo.

### Semente
É o número que alimenta o escalonador aleatório. **Mesma semente = mesma intercalação, sempre.** Torna reproduzível um bug que no mundo real é não determinístico.

---

## 1. Elementos comuns da tela

| Região | O que mostra | Por quê |
|---|---|---|
| **Faixa colorida no topo** | Vermelha: `DEADLOCK: espera circular F0 → F1 → … → F0`. Laranja: `TRAVADO` ou "terminou mas count errado". Verde: concluído com sucesso e o resumo. | O veredito da execução em uma linha |
| **Chip na toolbar** | Passo i/N · Executando · Concluído · Travado · Deadlock · Rodando programa C | Estado atual |
| **Card "Como funciona / Resultado esperado / O que observar"** | O algoritmo, a previsão e onde olhar | Falar a previsão antes, mostrar que aconteceu depois |
| **"Agora: X está no comando"** | Qual thread o escalonador escolheu neste passo | Mostra que o SO intercala as threads |
| **Painel "Passo i de N"** | A descrição em português + **a linha de C** que acabou de rodar + o arquivo `.c` | Liga a animação ao código real |
| **Threads** | Bolinha: azul = rodou agora, verde = pode rodar, vermelha = bloqueada, cinza = terminou. Texto de status. `reg=` (registrador). ⏳N = passos bloqueada | Estado de cada thread |
| **Log / Eventos (trace)** | Histórico de todos os passos `#i` | Dá para reconstruir a execução |
| **Saída do programa C** (só no modo real) | O `printf` do binário | Prova que o programa rodou de verdade |

---

## 2. Jantar dos Filósofos

### Cenário
5 filósofos (F0–F4) numa mesa redonda, 5 garfos (0–4). O filósofo **i** usa o garfo **i** (esquerda) e o **(i+1) % 5** (direita). Cada garfo é um **mutex** (só um dono). Na simulação cada um come 3 vezes (6 vezes no Grafo).

Ciclo de cada filósofo: `pensar → fica com fome → pega garfo 1 → pega garfo 2 → comer → devolve os dois → repete`.

### Tela da mesa
- **Círculo de filósofos** com cor e ícone: azul 👤 pensando, laranja com fome, verde 🍴 comendo, vermelho 🔒 bloqueado, ✓ satisfeito.
- **Garfos**: perto de um filósofo = está com ele. No meio da mesa = livre. Passe o mouse para ver "Garfo 2 — com F2".
- **🍝N** abaixo de cada filósofo = refeições feitas.
- **Setas tracejadas "espera"**: A → B = A quer um garfo que B segura (aresta do grafo de espera).
- **Setas vermelhas grossas** = as arestas formam um **ciclo** → deadlock.
- **Vagas do garçom: N** (só na versão Garçom).
- **Condições de Coffman** (painel direito), as 4 condições necessárias para deadlock:
  1. **Exclusão mútua**: garfo é de um só por vez.
  2. **Posse e espera**: segura um garfo enquanto espera o outro.
  3. **Não preempção**: ninguém tira o garfo da mão do outro.
  4. **Espera circular**: ciclo de esperas.
  - Vermelho ✔ = condição presente. A 4ª só acende quando o ciclo realmente se forma. Nas soluções a 4ª aparece **riscada em verde: "quebrada pela solução"**.

🗣 "Se as quatro valem, há deadlock. Basta quebrar uma para evitar. As duas soluções quebram a espera circular."

### 2.1 Deadlock (vermelho) — `versao_deadlock.c`
**Processo, passo a passo:**
1. Cada filósofo pensa e fica com fome.
2. `pthread_mutex_lock(&garfo[i])` → pega o garfo **esquerdo**.
3. `pthread_barrier_wait(&barreira)` → espera **todos os 5** pegarem o esquerdo. (Truque didático para o deadlock acontecer **sempre**; o bug real é só a ordem esquerda → direita.)
4. Barreira liberada → `pthread_mutex_lock(&garfo[(i+1)%5])` tenta o **direito**, que está com o vizinho.
5. Todos bloqueiam. Ninguém solta nada.

**Na tela:** os 5 ficam vermelhos, cada um com um garfo, setas vermelhas F0 → F1 → F2 → F3 → F4 → F0, faixa **DEADLOCK**, as 4 condições acesas, 🍝0.
**No modo real:** uma thread monitora o progresso. Se ninguém termina em 4 s, ela imprime "DEADLOCK DETECTADO após 4 segundos sem progresso!" e a cadeia circular, e encerra o programa. Isso é detecção por **timeout** (suspeita); a versão Grafo faz a detecção por **ciclo** (prova).

🗣 "Cada um segura a esquerda e espera a direita, que está com o vizinho. Ninguém solta: é a espera circular."

### 2.2 Grafo (detecção) — `versao_deadlock_grafo.c`
**Processo:** a mesma estratégia (esquerda e depois direita). **Na simulação não há barreira**, então quem decide a ordem é o escalonador. (No C real, a 1ª refeição ainda usa uma barreira para forçar o ciclo; a novidade do C é a *detecção* por grafo.) Paralelamente, o programa monta o **grafo de espera** e procura um ciclo.
- Às vezes um filósofo pega os dois garfos antes de o vizinho pegar um, e todos comem.
- Às vezes os 5 pegam a esquerda "ao mesmo tempo" e surge o ciclo.

**Na tela:** clique **Nova execução** (troca a semente) até ver os dois desfechos: verde "todos comeram" ou vermelho com o ciclo.
**No real:** imprime "Filósofo 0 espera pelo garfo que Filósofo 1 segura …" e "essa cadeia fecha um ciclo → espera circular provada".

🗣 "O deadlock depende da intercalação: nem sempre acontece, e é por isso que é perigoso. Timeout é só suspeita. **Ciclo no grafo é prova.**"

### 2.3 Garçom (verde) — `versao_garcom.c`
**Processo:**
1. Com fome → `sem_wait(&garcom)`: pede uma vaga. O garçom é um **semáforo contador iniciado em 4**.
2. Se as 4 vagas estão ocupadas, o 5º **bloqueia antes de tocar em garfo**.
3. Pega esquerda e direita, come, devolve os garfos.
4. `sem_post(&garcom)` libera a vaga.

**Por que funciona:** com 5 garfos e no máximo 4 pessoas disputando, pelo menos uma sempre consegue os dois garfos (casa dos pombos). Assim o ciclo de 5 nunca fecha.
**Na tela:** "Vagas do garçom" vai a 0 e no máximo 4 aparecem tentando. O 5º fica vermelho **esperando o garçom, sem garfo na mão**. Termina com faixa verde. "Espera circular" fica riscada.

### 2.4 Ordenação de recursos (verde) — `versao_ordenacao_recursos.c`
**Processo:** cada filósofo pega primeiro o garfo de **menor número**. F0–F3 pegam esquerda e depois direita, mas **F4 pega o garfo 0 antes do 4**, ao contrário dos outros.
**Por que funciona:** com uma ordem global, toda espera vai de número menor para maior. Um ciclo exigiria voltar para um número menor, o que é impossível.
**Na tela:** observe F0 e F4 disputando o garfo 0. Quem perde fica bloqueado **sem segurar nada**, então não prende ninguém. As setas nunca se fecham em círculo. Faixa verde.

🗣 "Garçom limita **quantos** disputam; ordenação define **em que ordem** disputam. Os dois quebram a espera circular."

**Real (as duas):** "Filósofo i comeu 5 vezes" para os 5 → sem deadlock nem inanição.

---

## 3. Produtor-Consumidor

### Cenário
Buffer circular de **5 posições**. Produtores (P) colocam itens, consumidores (C) retiram. Compartilham `buffer[]`, `in`, `out` e `count`. Simulação: 2P + 2C, 4 itens cada. Item 11, 12… = do P0; 21, 22… = do P1.

### Tela
- **Faixa Produtores** (laranja) em cima, **Consumidores** (verde-água) embaixo, com o estado de cada thread.
- **Buffer `[0]…[4]`**: caixa verde com número = ocupada; "—" = vazia.
- **`in ↓`** (azul) = onde o próximo item **entra**. **`out ↑`** (roxo) = de onde o próximo **sai**. Os dois andam em círculo: `(i+1) % 5`.
- **Métricas**:
  - `count` = o que a variável diz.
  - `posições ocupadas` = o que realmente está no buffer.
  - **Devem ser iguais.** `count` fica **vermelho** quando divergem.
  - `produzidos`, `consumidos`, `esperado no total` (8).
  - `atualizações perdidas` (só na quebrada).
- **Só na corrigida**: `mutex com P0` / `mutex livre` 🔒, e as filas 💤 `not_full: …` e `not_empty: …` (quem está dormindo em cada condição).
- **`reg=N`** amarelo na lista de threads = o valor que a thread leu de `count` e **ainda vai escrever**.

### 3.1 Quebrada (vermelho) — `versao_quebrada.c`
**Processo do produtor (sem nenhum lock):**
1. `item = produzir()`
2. `while (count == BUFFER_SIZE) ;` → **espera ocupada**: só checa e segue.
3. `buffer[in] = item;`
4. `in = (in+1) % 5;`
5. `count++` dividido em 3 instruções:
   - 1/3 `reg = count` (lê)
   - 2/3 `reg = reg + 1` (soma no registrador)
   - 3/3 `count = reg` (escreve)

O consumidor faz o espelho: lê `buffer[out]`, avança `out` e faz `count--` nas mesmas 3 etapas.

**Onde quebra (o roteiro para mostrar):**
1. P0 lê `count = 2` → aparece `reg=2`.
2. O escalonador troca para C0, que lê `count = 2` → `reg=2`.
3. P0 escreve 3. C0 escreve 1.
4. O resultado deveria ser 2. O log mostra **"⚠️ count já era 3: uma atualização foi PERDIDA"**, `count` fica vermelho e `atualizações perdidas` sobe.

Outros sintomas que podem aparecer:
- `count` negativo, com aviso "impossível".
- Dois produtores escrevendo na mesma posição (`in` lido igual), o que perde um item.
- Travar, porque a espera ocupada confia num `count` errado.

**Faixa final** laranja: "Terminou, mas count = X (deveria ser 0): N atualizações perdidas".
**Real:** com 80 000 itens os totais saem errados e **mudam a cada execução** (`overflow_events`, `underflow_events`).

🗣 "`count++` parece uma operação, mas são três. Se a troca de thread cai no meio, uma escrita apaga a outra. Esse não determinismo é a assinatura da race condition."

### 3.2 Corrigida (verde) — `versao_corrigida.c`
**Processo do produtor:**
1. `pthread_mutex_lock(&mutex)` → só ele mexe no buffer.
2. `while (count == 5) pthread_cond_wait(&not_full, &mutex)` → se cheio, **solta o mutex e dorme** em `not_full`. Ao acordar, readquire o mutex e **re-checa** (por isso é `while`).
3. `buffer[in] = item; in++; count++` → agora é seguro, porque ninguém interrompe dentro da região crítica.
4. `pthread_cond_signal(&not_empty)` → acorda um consumidor que dormia porque o buffer estava vazio.
5. `pthread_mutex_unlock(&mutex)`.

O consumidor é simétrico: espera em `not_empty`, retira e sinaliza `not_full`.

**Por que cada peça:**
| Peça | Resolve |
|---|---|
| mutex | Exclusão mútua: acaba com a race no `count` e nos índices |
| `not_full` / `not_empty` | Espera **sem gastar CPU** (no lugar da espera ocupada) |
| `cond_wait` solta o mutex | Senão quem dorme seguraria o lock e ninguém produziria/consumiria → deadlock |
| `while` em vez de `if` | *Spurious wakeup*, e outra thread pode ter pego o item antes |

**Na tela:**
- O ícone do mutex mostra o dono.
- As outras threads ficam vermelhas **"esperando mutex"**.
- Com o buffer cheio, o produtor aparece em 💤 `not_full`; com o buffer vazio, o consumidor aparece em 💤 `not_empty`.
- `count` = posições ocupadas **sempre**.
- Faixa verde: "8 itens consumidos, count = 0".

**Real:** `TOTAL_PRODUZIDO=80000 TOTAL_CONSUMIDO=80000` com somas iguais, idêntico em toda execução.

🗣 "O mutex protege os dados; a variável de condição coordena quem espera o quê."

---

## 4. Leitores-Escritores

### Cenário
Um **dado compartilhado**. Vários leitores podem ler **juntos**; um escritor precisa de acesso **exclusivo** (nem leitor, nem outro escritor). Simulação: 4 leitores (L0–L3) + 2 escritores (E0–E1), 2 rodadas cada.

### Tela
- **Caixa "Dado compartilhado"**: mostra quem está dentro. **Azul** = leitores lendo (vários). **Roxo** = um escritor escrevendo. "vazio" = ninguém.
- **`read_count`** = quantos leitores estão dentro. **`write_count`** (só prioridade escritor) = escritores querendo entrar.
- **`violações = 0`**: o app confere a cada passo se houve leitor com escritor, ou dois escritores juntos. Se acontecesse, ficaria vermelho. **Tem que ser 0 sempre**, e essa é a prova de corretude.
- **Fila de espera (bloqueados)** = quem está travado num semáforo agora.
- **Fora** = quem não está acessando.
- **⏳N** nas threads = passos que ficou bloqueada → mede a **espera/inanição**.

### 4.1 Prioridade leitor — `prioridade_leitor.c`
Semáforos: `mutex` (protege `read_count`) e `wrt` (acesso exclusivo ao dado).

**Leitor:**
1. `sem_wait(mutex)`; `read_count++`.
2. Se é o **primeiro** (`read_count == 1`) → `sem_wait(wrt)`: tranca para os escritores.
3. `sem_post(mutex)` → **lê** (outros leitores podem entrar juntos).
4. `sem_wait(mutex)`; `read_count--`.
5. Se é o **último** (`read_count == 0`) → `sem_post(wrt)`: libera os escritores.

**Escritor:** `sem_wait(wrt)` → escreve → `sem_post(wrt)`.

**Problema:** enquanto houver **algum** leitor dentro, `wrt` não é liberado. Se leitores ficam chegando, o escritor **nunca entra** → **inanição (starvation) do escritor**.
**Na tela:** escritores na fila com ⏳ crescendo enquanto leitores entram e saem. `violações = 0`.
**Real:** "valor final 9 (esperado 9)" e "tempo médio de espera por escritor ≈ 30 ms".

🗣 "É correto, nunca há conflito, mas é injusto: o escritor pode passar fome."

### 4.2 Prioridade escritor — `prioridade_escritor.c`
Semáforos: `mutex1` (protege `read_count`), `mutex2` (protege `write_count`), `wrt` e **`read_try`** (a "porta" dos leitores).

**Leitor:**
1. `sem_wait(read_try)` → **passa pela porta** (bloqueia se há escritor esperando).
2. `mutex1`, `read_count++`. Se é o primeiro, `sem_wait(wrt)`.
3. Solta `mutex1` e `read_try` → lê.
4. Sai como antes: o último leitor libera `wrt`.

**Escritor:**
1. `mutex2`, `write_count++`. Se é o **primeiro escritor** → `sem_wait(read_try)`: **fecha a porta para NOVOS leitores**.
2. `sem_wait(wrt)` → espera os leitores que **já estão dentro** saírem → escreve → `sem_post(wrt)`.
3. `write_count--`. Se é o último escritor → `sem_post(read_try)`: reabre a porta.

**Na tela:** quando um escritor chega, leitores novos vão para a fila (presos em `read_try`), os de dentro terminam e o escritor entra. Agora o ⏳ cresce nos **leitores**. `violações = 0`.
**Real:** escritor ≈ 24 ms, leitor ≈ 43 ms. **Inverteu quem espera.**

🗣 "Trocar a prioridade não elimina a inanição, só muda quem sofre. Agora são os leitores. É um trade-off."

---

## 5. Resumo para fechar

| Versão | Problema mostrado / técnica | Condição/propriedade | Resultado |
|---|---|---|---|
| JF Deadlock | Espera circular | As 4 de Coffman | Trava sempre |
| JF Grafo | Detecção por ciclo | Ciclo = prova | Depende da intercalação |
| JF Garçom | Semáforo contador (4) | Quebra espera circular | Nunca trava |
| JF Ordenação | Ordem global de recursos | Quebra espera circular | Nunca trava |
| PC Quebrada | Race condition em `count++` | Falta exclusão mútua | Totais errados, variam |
| PC Corrigida | Mutex + 2 variáveis de condição | Exclusão + espera sem CPU | Sempre 80 000 / count 0 |
| LE Prio. leitor | `mutex` + `wrt` | Exclusão ok, escritor passa fome | Correto, injusto c/ escritor |
| LE Prio. escritor | `+ read_try`, `mutex2` | Exclusão ok, leitor passa fome | Correto, injusto c/ leitor |

**Provas de corretude** (para citar):
- `make test` → 26/26, incluindo o controle negativo (as versões com deadlock **precisam** travar).
- `make tsan` → ThreadSanitizer sem data race.
- `swift test` → 9/9.
