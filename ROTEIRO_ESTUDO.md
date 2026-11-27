# Roteiro de estudo — Sincronização de processos (C + SyncLab)

Objetivo: entender **cada algoritmo** a ponto de explicar ao professor
**o que ele faz, onde erra, por que a solução acerta e como cada coisa aparece na tela**.

Como estudar:
1. Leia a teoria (§1).
2. Para cada algoritmo, siga a ordem: **problema → código → erro → acerto → tela → perguntas**.
3. Abra o SyncLab ao lado e reproduza cada "▶ Faça no app".
4. No fim, responda o checklist (§6) sem olhar.

Documentos irmãos: [GUIA_CENARIOS.md](GUIA_CENARIOS.md) (tela detalhada), [GUIA_TELA_SYNCLAB.md](GUIA_TELA_SYNCLAB.md) (botões), [ROTEIRO_FALA.md](ROTEIRO_FALA.md) (fala cronometrada).

---

## 1. Teoria base (estude primeiro)

| Conceito | Definição curta | Onde aparece |
|---|---|---|
| **Thread** | Fluxo de execução que compartilha a memória do processo | Todas as versões (`pthread_create`) |
| **Região crítica** | Trecho que acessa dado compartilhado e não pode ser executado por duas threads ao mesmo tempo | `count++`, `buffer[in]`, `read_count++` |
| **Race condition** | Resultado depende da ordem em que o escalonador intercala as threads | PC quebrada |
| **Operação atômica** | Executa inteira, sem poder ser interrompida no meio | Cada passo do SyncLab |
| **Exclusão mútua** | Garantir que só uma thread está na região crítica | `pthread_mutex_lock` |
| **Mutex** | Trava com dono: quem trava é quem destrava. Valor 0/1 | Garfos, PC corrigida |
| **Semáforo** | Contador: `wait` decrementa (bloqueia em 0), `post` incrementa. Sem dono | Garçom (4), `wrt`, `read_try` |
| **Variável de condição** | Fila onde a thread dorme até alguém sinalizar. Sempre usada com um mutex | `not_full`, `not_empty` |
| **Espera ocupada** (*busy wait*) | Fica em loop checando e gastando CPU | Simulação da PC quebrada, `trylock` do Grafo |
| **Deadlock** | Conjunto de threads em que cada uma espera algo que outra do conjunto segura. Ninguém avança | JF Deadlock |
| **Inanição** (*starvation*) | O sistema avança, mas uma thread específica espera indefinidamente | LE (as duas prioridades) |
| **Spurious wakeup** | `cond_wait` pode retornar sem ninguém ter sinalizado | Motivo do `while` |

### Condições de Coffman (as 4 são **necessárias** para deadlock)
1. **Exclusão mútua**: o recurso não é compartilhável.
2. **Posse e espera** (*hold and wait*): segura um recurso enquanto espera outro.
3. **Não preempção**: o recurso não pode ser tomado à força.
4. **Espera circular**: existe um ciclo de esperas.

Estratégias: **prevenção** (quebrar uma das 4 por construção, como o Garçom e a Ordenação), **detecção** (deixar acontecer e achar o ciclo, como o Grafo), evitação (Banqueiro, que não foi implementado) e ignorar (avestruz).

### Semáforo × Mutex (pergunta clássica)
- O mutex tem **dono** e serve para **exclusão mútua**.
- O semáforo é um **contador**, serve para **limitar quantidade** ou **sinalizar**, e outra thread pode dar `post`.
- No macOS o `sem_init` não funciona (ENOSYS). Por isso [include/sem_compat.h](include/sem_compat.h) implementa o semáforo com mutex + cond.

---

## 2. Como o SyncLab representa uma execução

- **Simulação**: cada thread é uma lista de instruções atômicas. A cada passo, o escalonador (aleatório, com **semente**) escolhe **uma** thread executável e roda **uma** instrução dela. Mesma semente = mesma execução, então dá para **reproduzir** um bug.
- **Execução real**: roda o binário C, que emite eventos `@@` ([include/trace.h](include/trace.h)). O app converte esses eventos em passos ([TraceReal.swift](SyncLab/Sources/SyncLab/TraceReal.swift)).
- **Detecção na tela**:
  - **Travado** = ninguém pode avançar e nem todos terminaram.
  - **Deadlock** = travado **+ ciclo** no grafo de espera (A → B se A está bloqueada num recurso de B).

Elementos fixos da tela:

| Elemento | Leitura |
|---|---|
| Faixa do topo | Vermelha = deadlock com o ciclo; laranja = travado ou resultado errado; verde = sucesso |
| "Passo i de N" | Texto do que aconteceu + **linha de C** que rodou + arquivo |
| Lista de threads | Bolinha: azul = rodou agora, verde = pronta, vermelha = bloqueada, cinza = terminou. `reg=` = valor em registrador. ⏳N = passos bloqueada |
| Log | Histórico `#0…#N` |
| Controles | Reiniciar · Voltar (←) · Executar/Pausar (espaço) · Avançar (→) · Fim · slider Passo · Velocidade · Semente · Nova execução · Rodar programa C (⌘↩) |

---

## 3. Produtor-Consumidor

### 3.1 O problema
Buffer **circular** de 5 posições, com `in` (onde entra), `out` (onde sai) e `count` (quantos tem). Produtores inserem e consumidores retiram. É preciso garantir três coisas:
- **(a)** ninguém corrompe `buffer`/`in`/`out`/`count` (exclusão mútua);
- **(b)** o produtor não escreve com o buffer cheio;
- **(c)** o consumidor não lê com o buffer vazio (sincronização por condição).

No C: 4 produtores × 20 000 itens = **80 000**, mais 4 consumidores. Na simulação: 2P + 2C, 4 itens cada (8 no total).

### 3.2 Versão quebrada — `produtor_consumidor/versao_quebrada.c`
```c
buffer[in] = item;            // sem lock
in = (in + 1) % BUFFER_SIZE;
count++;                      // ler → somar → escrever
```
No C, se o buffer está cheio ou vazio, ele só conta `overflow_events`/`underflow_events` e **segue mesmo assim**. Na simulação o mesmo bug é mostrado com uma espera ocupada `while (count == N) ;`.

**ERROS (o que dá errado e por quê):**
| Erro | Causa | Sintoma |
|---|---|---|
| **Atualização perdida** em `count` | `count++` não é atômico: duas threads leem o mesmo valor e as duas escrevem valor+1 | `count` ≠ posições ocupadas; `count` final ≠ 0 |
| **Item sobrescrito** | Dois produtores leem o mesmo `in` e escrevem na mesma posição | Total consumido ≠ produzido; somas não batem |
| **Leitura de lixo** | Consumidor lê sem haver item (não espera) | `underflow_events`, soma consumida errada |
| **Overflow** | Produtor escreve com o buffer cheio | `overflow_events` |
| **Não determinismo** | Depende da intercalação | Números mudam a cada execução |

**Tela (simulação):**
- `reg=2` amarelo em **duas** threads ao mesmo tempo é o momento do bug.
- O log mostra "⚠️ count já era X: uma atualização foi PERDIDA".
- A métrica `count` fica **vermelha** (diferente das posições ocupadas), e `atualizações perdidas` > 0.
- Às vezes aparece `count` negativo com o aviso "impossível".
- Faixa final **laranja**: "count = X (deveria ser 0)".

**Tela (real):** a saída mostra totais errados e os números mudam ao rodar de novo.

▶ **Faça no app:** Quebrada, Simulação. Avance com → até um produtor mostrar `reg=`. Se a próxima thread também ler `count`, você verá a perda. Se não acontecer, clique **Nova execução**.

### 3.3 Versão corrigida — `produtor_consumidor/versao_corrigida.c`
```c
pthread_mutex_lock(&mutex);
while (count == BUFFER_SIZE)
    pthread_cond_wait(&not_full, &mutex);   // solta mutex e dorme
buffer[in] = item; in = (in+1) % N; count++;
pthread_cond_signal(&not_empty);            // acorda um consumidor
pthread_mutex_unlock(&mutex);
```
O consumidor é simétrico (`while (count == 0) cond_wait(&not_empty)` … `signal(&not_full)`).

**Término:** cada produtor decrementa `producers_active`. O último faz `pthread_cond_broadcast(&not_empty)` para acordar **todos** os consumidores, que saem quando `count == 0 && producers_active == 0`.

**ACERTOS (por que cada peça existe):**
| Peça | Resolve | Se tirar… |
|---|---|---|
| `mutex` | Exclusão mútua em `buffer`/`in`/`out`/`count` | Volta a race condition |
| `while (cheio) cond_wait(not_full)` | Produtor espera sem gastar CPU | Overflow, ou espera ocupada |
| `cond_wait` **solta o mutex** | Outros conseguem consumir enquanto ele dorme | Deadlock: dorme segurando a trava |
| `while` em vez de `if` | Spurious wakeup + outra thread pode ter "roubado" o espaço/item | Insere com buffer cheio |
| `signal` após inserir/retirar | Acorda quem dorme na condição oposta | Threads dormem para sempre |
| `broadcast` no fim | Todos os consumidores percebem que acabou | Consumidores presos no fim |

**Tela (simulação):**
- 🔒 "mutex com P0": as outras threads ficam vermelhas "esperando mutex".
- Com o buffer cheio, o produtor aparece em 💤 `not_full`. Com o buffer vazio, o consumidor aparece em 💤 `not_empty`.
- O `condWait` aparece em **dois passos**: "solta o mutex e dorme" e depois "acorda e readquire o mutex".
- `count` = posições ocupadas **em todo passo**.
- Faixa **verde**: "8 itens consumidos, count = 0".

**Tela (real):** `TOTAL_PRODUZIDO=80000 TOTAL_CONSUMIDO=80000`, somas iguais, idêntico em toda execução.

▶ **Faça no app:** troque várias sementes. O resultado é sempre verde. Mostre o momento em que um consumidor dorme em `not_empty` e é acordado por um `signal`.

### 3.4 Perguntas prováveis
- *Por que `while` e não `if`?* Por causa do spurious wakeup e porque, entre o `signal` e a thread readquirir o mutex, outra thread pode ter pego o recurso. É preciso re-checar.
- *Por que o `cond_wait` recebe o mutex?* Para **soltar e dormir atomicamente**. Sem isso, um `signal` entre o "soltar" e o "dormir" seria perdido (*lost wakeup*).
- *Daria para fazer com semáforos?* Sim, a solução clássica usa `empty = N`, `full = 0` e `mutex = 1`.
- *`signal` × `broadcast`?* `signal` acorda uma thread; `broadcast` acorda todas. Aqui o `broadcast` é usado só no término.

---

## 4. Jantar dos Filósofos

### 4.1 O problema
5 filósofos e 5 garfos (cada garfo é um **mutex**). O filósofo *i* usa o garfo *i* (esquerda) e o garfo *(i+1)%5* (direita). Ciclo: pensar → fome → pegar 2 garfos → comer → soltar. É preciso evitar **deadlock** e, idealmente, **inanição**.

**Tela da mesa (todas as versões):**
| Elemento | Significado |
|---|---|
| Cor do filósofo | Azul pensando · laranja com fome · verde comendo (🍴) · vermelho bloqueado (🔒) · ✓ satisfeito |
| Posição do garfo | Junto do filósofo = é dele; no centro = livre (tooltip "Garfo g — com Fi") |
| 🍝N | Refeições feitas |
| Seta tracejada "espera" | Aresta A → B do grafo de espera |
| Setas vermelhas grossas | Ciclo = deadlock |
| Painel Coffman | ✔ vermelho = presente; ✗ verde riscado = "quebrada pela solução" |

### 4.2 Deadlock — `jantar_filosofos/versao_deadlock.c`
```c
pthread_mutex_lock(&garfo[esq]);
pthread_barrier_wait(&barreira);   // todos com o esquerdo na mão
pthread_mutex_lock(&garfo[dir]);   // dir está com o vizinho → bloqueia
```
**ERRO:** todos usam a mesma ordem (esquerda → direita), num círculo, e com isso as **4 condições de Coffman** valem. A barreira só garante que o bug apareça **sempre** na demonstração; ela não é a causa. A causa é a ordem.
Detecção no C: uma thread monitora. Se ninguém termina em **4 s**, imprime "DEADLOCK DETECTADO" e a cadeia, e encerra. Isso é detecção por **timeout**, que é só uma **suspeita**.

**Tela:** os 5 filósofos ficam vermelhos, cada um com 1 garfo, setas F0 → F1 → F2 → F3 → F4 → F0 em vermelho, faixa "DEADLOCK: espera circular …", as 4 condições acesas e 🍝0 em todos.

▶ **Faça no app:** Executar (espaço). Em poucos passos trava. Aponte as 4 condições no painel.

### 4.3 Grafo (detecção) — `jantar_filosofos/versao_deadlock_grafo.c`
- `dono[g]` = quem segura o garfo *g* (-1 se livre). `esperando_por[i]` = garfo que *i* quer.
- Aresta: `i → dono[esperando_por[i]]`. Uma thread detectora roda **DFS a cada 200 ms** procurando ciclo, com o vetor `na_pilha`: voltar a um nó que está na pilha = ciclo.
- Usa `pthread_mutex_trylock` em loop (em vez de `lock`) para a thread bloqueada **continuar visível** no grafo. O custo é uma espera ocupada leve (`usleep(1000)`).
- No C, a 1ª refeição ainda tem barreira para forçar o ciclo. **Na simulação não há barreira**, então às vezes trava e às vezes não.

**ACERTO conceitual:** **ciclo no grafo de espera = prova** de espera circular (com recursos de instância única), enquanto timeout é só suspeita.
**Tela (sim.):** troque a semente: ora faixa verde ("todos comeram"), ora vermelha com o ciclo. **Real:** imprime "Filósofo 0 espera pelo garfo que Filósofo 1 segura…" e "essa cadeia fecha um ciclo".

### 4.4 Garçom — `jantar_filosofos/versao_garcom.c`
```c
sem_wait(&garcom);              // semáforo iniciado em 4
lock(esq); lock(dir); comer(); unlock(dir); unlock(esq);
sem_post(&garcom);
```
**ACERTO:** no máximo 4 disputam 5 garfos, então pelo menos 1 consegue os dois (casa dos pombos). O ciclo de 5 é impossível, e assim **quebra a espera circular**. O 5º espera **antes** de pegar qualquer garfo, então não segura nada enquanto espera.
**Limitação:** o garçom é um ponto central e reduz um pouco o paralelismo.
**Tela:** "Vagas do garçom: N" desce até 0. O 5º fica vermelho **sem garfo** (esperando o garçom). Coffman: "Espera circular" riscada em verde. Faixa verde.
**Real:** os 5 comem 5 vezes.

### 4.5 Ordenação de recursos — `jantar_filosofos/versao_ordenacao_recursos.c`
```c
int primeiro = min(esq, dir), segundo = max(esq, dir);
lock(primeiro); lock(segundo);
```
**ACERTO:** com uma ordem global, toda espera vai de um número menor para um maior. Um ciclo exigiria voltar a um número menor, o que é impossível, então **quebra a espera circular** sem coordenador central. Só o F4 muda: pega o garfo 0 antes do 4.
**Tela:** F0 e F4 disputam o garfo 0. Quem perde espera **de mãos vazias** e por isso não prende ninguém. As setas nunca fecham círculo. Faixa verde.

### 4.6 Perguntas prováveis
- *Qual condição de Coffman cada solução quebra?* As duas quebram a **espera circular**.
- *Garçom × Ordenação?* O garçom limita **quantos** disputam (tem coordenador). A ordenação define **a ordem** (é distribuída e mais escalável).
- *Outras soluções?* Pegar os dois garfos atomicamente ou soltar se não conseguir o segundo (`trylock`, quebra posse e espera, mas pode causar *livelock*); filósofo assimétrico (par/ímpar); solução de Chandy/Misra.
- *Por que a barreira?* Para tornar o deadlock **reproduzível** na apresentação; o bug existe sem ela.
- *Timeout × grafo?* Timeout pode ser falso positivo (alguém só demorou). O ciclo é definitivo.

---

## 5. Leitores-Escritores

### 5.1 O problema
Um dado compartilhado. **Vários leitores juntos**, mas o **escritor sozinho** (nem leitor, nem outro escritor). Propriedade de segurança: **violações = 0**. Propriedade de justiça: ninguém deve esperar para sempre.
No C: 6 leitores + 3 escritores, 3 rodadas, com medição do tempo de espera. Na simulação: 4L + 2E, 2 rodadas.

**Tela (todas):**
| Elemento | Significado |
|---|---|
| Caixa "Dado compartilhado" | Azul = leitores dentro (vários); roxo = escritor (um só); "vazio" |
| `read_count` / `write_count` | Leitores dentro / escritores querendo |
| `violações = N` | Contador de leitor+escritor ou 2 escritores juntos. **Deve ser 0** |
| Fila de espera | Bloqueados agora |
| Fora | Quem não está acessando |
| ⏳N | Quanto cada thread esperou, a medida da inanição |

### 5.2 Prioridade leitor — `leitores_escritores/prioridade_leitor.c`
```c
// leitor
sem_wait(&mutex); read_count++;
if (read_count == 1) sem_wait(&wrt);   // 1º leitor tranca escritores
sem_post(&mutex);
  ler();
sem_wait(&mutex); read_count--;
if (read_count == 0) sem_post(&wrt);   // último leitor destranca
sem_post(&mutex);
// escritor
sem_wait(&wrt); escrever(); sem_post(&wrt);
```
**ACERTOS:**
- Exclusão garantida: o escritor precisa de `wrt`, e enquanto houver leitor dentro, `wrt` está tomado.
- `read_count` é protegido por `mutex` (senão teria a mesma race do `count++`).
- Leitores leem em paralelo.

**ERRO (justiça):** se leitores continuam chegando, `read_count` nunca chega a 0 e o escritor **passa fome**.
**Tela:** escritores na fila com ⏳ crescendo, leitores entrando e saindo, `violações = 0`.
**Real:** "valor final 9 (esperado 9)" e espera do escritor ≈ 30 ms.

### 5.3 Prioridade escritor — `leitores_escritores/prioridade_escritor.c`
Novos elementos: `read_try` (a "porta" dos leitores), `write_count` e `mutex2`.
```c
// leitor
sem_wait(&read_try);                    // passa pela porta
  sem_wait(&mutex1); read_count++; if (==1) sem_wait(&wrt); sem_post(&mutex1);
sem_post(&read_try);
  ler();  ... (saída igual)
// escritor
sem_wait(&mutex2); write_count++;
if (write_count == 1) sem_wait(&read_try);   // fecha a porta p/ NOVOS leitores
sem_post(&mutex2);
sem_wait(&wrt); escrever(); sem_post(&wrt);
sem_wait(&mutex2); write_count--;
if (write_count == 0) sem_post(&read_try);   // reabre
sem_post(&mutex2);
```
**ACERTO:** um escritor esperando impede **novos** leitores. Os que já estão dentro terminam e o escritor entra. Escritores seguidos passam na frente.
**ERRO (trade-off):** agora são os **leitores** que podem passar fome se os escritores não param. A inanição não sumiu, só mudou de lado.
**Tela:** quando o escritor chega, leitores novos vão para a fila (presos em `read_try`), o ⏳ cresce nos **leitores** e `violações = 0`.
**Real:** escritor ≈ 24 ms, leitor ≈ 43 ms. A espera inverteu em relação à outra versão.

▶ **Faça no app:** rode as duas versões com a mesma semente e compare o ⏳ de leitores e escritores.

### 5.4 Perguntas prováveis
- *Por que dois mutex na prioridade escritor?* `mutex1` protege `read_count` e `mutex2` protege `write_count`. São contadores independentes; um mutex só serializaria sem necessidade.
- *O que é `read_try`?* Um semáforo-porta: o primeiro escritor o fecha e o último reabre.
- *Existe solução sem inanição?* Sim, a versão **justa** com fila FIFO (um semáforo "fila"/*turnstile* que todos passam em ordem de chegada). Não foi implementada aqui.
- *Por que `wrt` é semáforo e não mutex?* Porque quem trava (o 1º leitor) pode não ser quem destrava (o último leitor). Mutex exige mesmo dono.

---

## 6. Verificação (para citar como evidência)

| Comando | O que prova | Resultado |
|---|---|---|
| `make test` | As soluções terminam com resultado correto, e as versões com deadlock **precisam** travar (controle negativo) | 26/26 OK |
| `make tsan` | ThreadSanitizer: ausência de **data race** nas versões corrigidas (não prova ausência de deadlock) | Nenhum relatório |
| `swift test` (em `SyncLab/`) | O motor reproduz deadlock, consistência e exclusão; roda o binário real | 9/9 OK |
| `make bench` | Gráficos de throughput / tempo de espera (precisa de matplotlib) | — |

## 7. Checklist de autoavaliação (responda sem olhar)

1. Por que `count++` não é atômico? Em quantos passos ele é dividido?
2. O que é `reg=` na tela e por que dois `reg=` iguais indicam bug?
3. Por que o `cond_wait` está dentro de `while`?
4. O que acontece se o `cond_wait` não soltasse o mutex?
5. Quais são as 4 condições de Coffman? Qual cada solução dos filósofos quebra?
6. Por que o garçom tem 4 vagas e não 5?
7. Por que a ordenação só muda o comportamento do F4?
8. Qual a diferença entre detectar deadlock por timeout e por grafo?
9. O que as setas vermelhas grossas significam na mesa?
10. Por que `wrt` é semáforo e não mutex?
11. Na prioridade leitor, quem passa fome e por quê? E na prioridade escritor?
12. O que `violações = 0` prova? E o ⏳?
13. Para que serve a semente? Por que "Nova execução" muda o resultado da PC quebrada mas não o da corrigida?
14. Qual a diferença entre o modo Simulação e o Execução real?
15. O TSan prova que não há deadlock? (Não, só prova a ausência de data race.)
