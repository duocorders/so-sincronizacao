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
| **Operação atômica** | Executa inteira, sem poder ser interrompida no meio | `pthread_mutex_lock`, `sem_wait` (o `count++` **não** é) |
| **Exclusão mútua** | Garantir que só uma thread está na região crítica | `pthread_mutex_lock` |
| **Mutex** | Trava com dono: quem trava é quem destrava. Valor 0/1 | Garfos, PC corrigida |
| **Semáforo** | Contador: `wait` decrementa (bloqueia em 0), `post` incrementa. Sem dono | Garçom (4), `wrt`, `read_try` |
| **Variável de condição** | Fila onde a thread dorme até alguém sinalizar. Sempre usada com um mutex | `not_full`, `not_empty` |
| **Espera ocupada** (*busy wait*) | Fica em loop checando e gastando CPU | `trylock` em loop do Grafo |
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

O SyncLab tem **um modo só: execução real**. Ele roda o próprio programa C, com threads reais do sistema operacional, e desenha o que elas fizeram.

1. **Rodar programa C** (⌘↩) roda `make bin/<programa>` (recompila só se o `.c` mudou) e depois `./bin/<programa>` com `SYNCLAB_TRACE=1`.
2. Com essa variável, cada thread imprime uma linha `@@ ...` a cada coisa importante que faz, por exemplo `@@ PEGA F2 2` ("o filósofo 2 pegou o garfo 2"). Quem imprime é a função `TRACE` em [include/trace.h](include/trace.h).
3. O app separa as linhas `@@` (eventos) do `printf` normal (que vai para "Saída do programa C") e transforma cada evento numa "foto" do estado ([TraceReal.swift](SyncLab/Sources/SyncLab/TraceReal.swift)).
4. Quando o programa termina, a tela **reproduz** essas fotos em ordem, como um replay. Threads reais são rápidas demais para ver ao vivo.
5. **Rodar de novo pode dar outra ordem**: quem escolhe qual thread roda é o **escalonador do sistema operacional**, que não é previsível. Na PC quebrada até os totais mudam.

- **Deadlock na tela**: a seta A → B aparece quando A espera um recurso que B segura (grafo de espera). Setas que fecham um **ciclo** = espera circular. Quem **declara** o deadlock é o próprio programa C (o monitor por timeout ou o detector por ciclo); o app só lê essa mensagem na saída.

Elementos fixos da tela:

| Elemento | Leitura |
|---|---|
| Faixa do topo | Vermelha = deadlock com o ciclo; laranja = travado ou resultado errado; verde = sucesso |
| "Evento i de N" | Texto do que aconteceu + **linha de C** correspondente + arquivo |
| Lista de threads | Bolinha: azul = emitiu o evento atual, verde = livre, vermelha = bloqueada, cinza = terminou. ⏳N = eventos que passou bloqueada |
| Saída do programa C | O `printf` do binário: deadlock em vermelho, sucesso em verde |
| Eventos (trace) | Histórico `#0…#N` |
| Controles | Rodar programa C (⌘↩) · Parar · Início · Voltar (←) · Reproduzir/Pausar (espaço) · Avançar (→) · Fim · slider Evento · Velocidade |

Os botões de navegação só ficam ativos depois que o programa termina: eles andam pelo que as threads **já fizeram**.

---

## 3. Produtor-Consumidor

### 3.1 O problema
Buffer **circular** de 5 posições, com `in` (onde entra), `out` (onde sai) e `count` (quantos tem). Produtores inserem e consumidores retiram. É preciso garantir três coisas:
- **(a)** ninguém corrompe `buffer`/`in`/`out`/`count` (exclusão mútua);
- **(b)** o produtor não escreve com o buffer cheio;
- **(c)** o consumidor não lê com o buffer vazio (sincronização por condição).

No C: 4 produtores (P1–P4) × 20 000 itens = **80 000**, mais 4 consumidores (C1–C4). Isso gera centenas de milhares de eventos, então a tela anima só os **primeiros 400**. O resultado completo está na **Saída do programa C**.

### 3.2 Versão quebrada — `produtor_consumidor/versao_quebrada.c`
```c
buffer[in] = item;            // sem lock
in = (in + 1) % BUFFER_SIZE;
count++;                      // ler → somar → escrever
```
No C, se o buffer está cheio ou vazio, ele só conta `overflow_events`/`underflow_events` e **segue mesmo assim**.

**Onde quebra:** P1 lê `count = 2` para um registrador; o SO troca para C1, que também lê `2`; P1 escreve 3 e C1 escreve 1. O certo seria 2: uma atualização foi **perdida**.

**ERROS (o que dá errado e por quê):**
| Erro | Causa | Sintoma |
|---|---|---|
| **Atualização perdida** em `count` | `count++` não é atômico: duas threads leem o mesmo valor e as duas escrevem valor+1 | `count` ≠ posições ocupadas; `count` final ≠ 0 |
| **Item sobrescrito** | Dois produtores leem o mesmo `in` e escrevem na mesma posição | Total consumido ≠ produzido; somas não batem |
| **Leitura de lixo** | Consumidor lê sem haver item (não espera) | `underflow_events`, soma consumida errada |
| **Overflow** | Produtor escreve com o buffer cheio | `overflow_events` |
| **Não determinismo** | Depende da intercalação | Números mudam a cada execução |

**Tela:**
- A métrica `count` fica **vermelha** quando diverge das posições ocupadas.
- `atualizações perdidas` sobe quando o `count` que a thread imprimiu não bate com produzidos − consumidos.
- A prova de verdade está na **Saída do programa C**: totais errados (`INCONSISTENTE!`, `NAO BATE`), `count` final ≠ 0, e os números **mudam a cada execução**.

▶ **Faça no app:** Quebrada → **Rodar programa C**. Anote os totais da saída e clique **Rodar de novo** duas ou três vezes: os números mudam. Depois use ← / → para procurar, nos 400 eventos animados, o momento em que o `count` fica vermelho.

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

**Tela:**
- Com o buffer cheio, o produtor aparece em 💤 `not_full`. Com o buffer vazio, o consumidor aparece em 💤 `not_empty`.
- `count` = posições ocupadas **em todo evento**.
- Faixa **verde** ao final.
- Saída do C: `TOTAL_PRODUZIDO=80000 TOTAL_CONSUMIDO=80000`, somas iguais, `count` final 0, idêntico em toda execução.

▶ **Faça no app:** Corrigida → **Rodar programa C** várias vezes. A ordem dos eventos muda, mas o resultado é sempre verde e sempre 80 000. Use ← / → para mostrar um consumidor dormindo em `not_empty` e sendo acordado depois que um produtor insere.

### 3.4 Perguntas prováveis
- *Por que `while` e não `if`?* Por causa do spurious wakeup e porque, entre o `signal` e a thread readquirir o mutex, outra thread pode ter pego o recurso. É preciso re-checar.
- *Por que o `cond_wait` recebe o mutex?* Para **soltar e dormir atomicamente**. Sem isso, um `signal` entre o "soltar" e o "dormir" seria perdido (*lost wakeup*).
- *Daria para fazer com semáforos?* Sim, a solução clássica usa `empty = N`, `full = 0` e `mutex = 1`.
- *`signal` × `broadcast`?* `signal` acorda uma thread; `broadcast` acorda todas. Aqui o `broadcast` é usado só no término.

---

## 4. Jantar dos Filósofos

### 4.1 O problema
5 filósofos e 5 garfos (cada garfo é um **mutex**). O filósofo *i* usa o garfo *i* (esquerda) e o garfo *(i+1)%5* (direita). Ciclo: pensar → fome → pegar 2 garfos → comer → soltar. É preciso evitar **deadlock** e, idealmente, **inanição**.
No C: no Deadlock e no Grafo cada filósofo tentaria comer **3** vezes; no Garçom e na Ordenação, **5** vezes.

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
if (r == 0) pthread_barrier_wait(&barreira_partida); // 1ª refeição: todos juntos
pthread_mutex_lock(&garfo[esq]);
if (r == 0) usleep(200000);        // dá tempo de todos pegarem o esquerdo
pthread_mutex_lock(&garfo[dir]);   // dir está com o vizinho → bloqueia
```
**ERRO:** todos usam a mesma ordem (esquerda → direita), num círculo, e com isso as **4 condições de Coffman** valem. A barreira e o `usleep` (só na 1ª refeição) garantem que o bug apareça **sempre** na demonstração; eles não são a causa. A causa é a ordem.
Detecção no C: uma thread `monitor` confere a cada 0,5 s. Se em **4 s** ninguém terminou, imprime "DEADLOCK DETECTADO após 4 segundos sem progresso!" e o estado de cada filósofo, e chama `exit(1)`. Isso é detecção por **timeout**, que é só uma **suspeita**.

**Tela:** os 5 filósofos ficam vermelhos, cada um com 1 garfo, setas F0 → F1 → F2 → F3 → F4 → F0 em vermelho, faixa "DEADLOCK: espera circular …", as 4 condições acesas e 🍝0 em todos. A mensagem do monitor aparece em vermelho na saída do C.

▶ **Faça no app:** **Rodar programa C** e espere uns 4 s até o monitor encerrar o programa. Depois clique **Reproduzir** (espaço) e veja os garfos sendo pegos até o ciclo fechar. Aponte as 4 condições no painel.

### 4.3 Grafo (detecção) — `jantar_filosofos/versao_deadlock_grafo.c`
- `dono[g]` = quem segura o garfo *g* (-1 se livre). `esperando_por[i]` = garfo que *i* quer.
- Aresta: `i → dono[esperando_por[i]]`. Uma thread detectora roda **DFS a cada 200 ms** procurando ciclo, com o vetor `na_pilha`: voltar a um nó que está na pilha = ciclo.
- Usa `pthread_mutex_trylock` em loop (em vez de `lock`) para a thread bloqueada **continuar visível** no grafo. O custo é uma espera ocupada leve (`usleep(1000)`).
- A 1ª refeição usa o mesmo empurrão do Deadlock (barreira + `usleep`), então ele **sempre trava**. A novidade não é o erro, é **como se detecta**.
- Achou o ciclo: imprime a cadeia e chama `exit(1)`, sem esperar timeout nenhum.

**ACERTO conceitual:** **ciclo no grafo de espera = prova** de espera circular (com recursos de instância única), enquanto timeout é só suspeita.
**Tela:** igual ao Deadlock: setas vermelhas em círculo e faixa **DEADLOCK**. **Saída do C:** "Filósofo 0 espera pelo garfo que Filósofo 1 segura", … , "Filósofo 4 espera pelo garfo que Filósofo 0 segura" e "essa cadeia fecha um ciclo → espera circular provada".

▶ **Faça no app:** **Rodar programa C** e compare com o Deadlock: aqui o programa termina logo, porque o detector acha o ciclo em menos de 1 s, em vez de esperar 4 s.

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
No C: 6 leitores (L1–L6) + 3 escritores (E1–E3), 3 rodadas cada, com medição do tempo de espera.

**Tela (todas):**
| Elemento | Significado |
|---|---|
| Caixa "Dado compartilhado" | Azul = leitores dentro (vários); roxo = escritor (um só); "vazio" |
| `read_count` / `write_count` | Leitores dentro / escritores querendo |
| `violações = N` | Contador de leitor+escritor ou 2 escritores juntos. **Deve ser 0** |
| Fila de espera | Bloqueados agora |
| Fora | Quem não está acessando |
| ⏳N | Por quantos eventos cada thread ficou bloqueada, a medida da inanição |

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

▶ **Faça no app:** rode as duas versões (**Rodar programa C**), vá até o **Fim** e compare o ⏳ de leitores e escritores. Confira também os tempos médios de espera na saída do C. Os números variam um pouco a cada execução, mas quem espera mais se inverte.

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
| `swift test` (em `SyncLab/`) | Roda os binários C reais e confere a leitura do trace (ciclo do deadlock, vagas do garçom) | Todos OK |
| `make bench` | Gráficos de throughput / tempo de espera (precisa de matplotlib) | — |

## 7. Checklist de autoavaliação (responda sem olhar)

1. Por que `count++` não é atômico? Em quantas operações (ler, somar, escrever) ele é dividido?
2. Se duas threads leem o mesmo valor de `count` antes de escrever, o que acontece? Onde isso aparece na saída do C?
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
13. Por que rodar o programa de novo muda os totais da PC quebrada, mas não os da corrigida?
14. Como o SyncLab sabe o que as threads fizeram? (O C imprime eventos `@@` com `SYNCLAB_TRACE=1`, o app lê e reproduz.) Por que a tela reproduz depois, em vez de mostrar ao vivo?
15. O TSan prova que não há deadlock? (Não, só prova a ausência de data race.)
