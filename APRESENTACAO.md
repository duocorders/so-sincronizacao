# Roteiro de Apresentação — Concorrência e Sincronização

Trabalho de Sistemas Operacionais · Checkpoint semanal

> Guia de fala. Tempo total: **~10 min**. Comandos sempre a partir da pasta do projeto.

---

## 1. Visão geral (30s)

**O que falar**

> "Implementei em C, com pthreads, os três problemas clássicos de sincronização: Produtor-Consumidor, Leitores-Escritores e Jantar dos Filósofos. Para cada um tenho uma versão que **expõe o problema** e uma ou mais que **o resolvem**. São threads reais do sistema operacional rodando na minha máquina, não uma simulação."

**Por que mostrar versões que quebram?** Sem a versão quebrada, a corrigida não prova nada. O contraste é o argumento central.

**Mostrar:** a árvore de pastas.

```
produtor_consumidor/   versao_quebrada.c · versao_corrigida.c
leitores_escritores/   prioridade_leitor.c · prioridade_escritor.c
jantar_filosofos/      versao_deadlock.c · versao_deadlock_grafo.c
                       versao_ordenacao_recursos.c · versao_garcom.c
include/sem_compat.h   semáforos portáveis (macOS)
tests/ · bench/        testes automatizados e benchmark
```

**Preparar antes:** `make` (compila tudo em `bin/`).

---

## 2. Conceitos-base (1 min, antes das demos)

| Termo | Definição curta |
|---|---|
| **Seção crítica** | Trecho de código que mexe em dado compartilhado e não pode ser executado por duas threads ao mesmo tempo. |
| **Race condition** | Resultado depende da ordem em que as threads se intercalam. |
| **Mutex** | Trava binária com dono: só uma thread por vez entra na seção crítica. |
| **Variável de condição** | Permite a uma thread dormir até uma condição ser verdadeira (ex.: buffer deixou de estar cheio). |
| **Semáforo** | Contador: permite até N threads ao mesmo tempo. Qualquer thread pode fazer `post`. |
| **Deadlock** | Threads bloqueadas para sempre, cada uma esperando um recurso que outra segura. |
| **Starvation** | O sistema avança, mas uma thread nunca é atendida. |

Frase-chave: **"O mutex protege os dados, a variável de condição coordena quem espera o quê."**

---

## 3. Produtor-Consumidor (2,5 min)

### O problema
Vários **produtores** colocam itens em um buffer de tamanho fixo (5 posições) e vários **consumidores** os retiram. Buffer, `in`, `out` e `count` são compartilhados.

### Passo a passo

**Passo 1 — Rodar a versão quebrada**
```bash
make run-pc-quebrada      # rode 2 ou 3 vezes
```
Apontar: `total_produced` esperado é **80000**, mas sai um valor menor, e **muda a cada execução**. As somas produzida e consumida não batem.

**Passo 2 — Explicar a causa**
`count++` parece uma operação, mas são **três**: ler, somar, escrever. Duas threads intercalam esses passos e uma atualização se perde. Isso é uma **race condition**. O não determinismo é a assinatura dela.

**Passo 3 — Rodar a versão corrigida**
```bash
make run-pc-corrigida
```
Apontar: sempre **80000**, somas iguais, `count` final 0.

**Passo 4 — Mostrar o código** ([versao_corrigida.c](produtor_consumidor/versao_corrigida.c))
- `pthread_mutex_lock` / `unlock`: exclusão mútua sobre o buffer.
- `pthread_cond_wait(&not_full, &mutex)`: produtor dorme se o buffer está cheio, sem gastar CPU.
- `pthread_cond_signal(&not_empty)`: avisa o consumidor que há item.
- `producers_active`: condição de término, para os consumidores não dormirem para sempre no final.

### Pergunta provável
- **Por que `while` e não `if` no `cond_wait`?** A thread pode acordar sem motivo (*spurious wakeup*), ou outra thread pode ter pego o item antes. Sempre se re-checa a condição.
- **Por que `cond_wait` recebe o mutex?** Ele solta o mutex e dorme de forma atômica; ao acordar, pega o mutex de volta.

---

## 4. Jantar dos Filósofos (4 min)

### O problema
5 filósofos em mesa redonda, 5 garfos (um entre cada par). Para comer, cada um precisa dos **dois** garfos vizinhos. É uma metáfora para processos que precisam de vários recursos ao mesmo tempo.

### Passo a passo

**Passo 1 — Deadlock (1 min)**
```bash
make run-jf-deadlock      # trava de propósito; um monitor encerra após ~4s
```
Todos pegam o garfo da **esquerda** e esperam o da direita, que está na mão do vizinho.

As **4 condições de Coffman** (todas precisam valer):
1. **Exclusão mútua** — um garfo serve a um filósofo.
2. **Posse e espera** — segura o esquerdo enquanto espera o direito.
3. **Não preempção** — ninguém toma o garfo à força.
4. **Espera circular** — 0 espera 1, 1 espera 2, ..., 4 espera 0.

> Para evitar deadlock, basta **quebrar uma** delas.

Nota honesta: a barreira e o `usleep(200000)` do código não criam o bug, só fazem o deadlock aparecer **sempre** na demo. O bug real é todos pegarem a esquerda primeiro.

**Passo 2 — Detecção por grafo de espera (1 min)**
```bash
make run-jf-deadlock-grafo
```
Nós = filósofos; aresta A→B = "A espera um garfo que B segura". **Ciclo no grafo = deadlock.**
Timeout é suspeita; ciclo no grafo é prova.

**Passo 3 — Solução 1: ordenação de recursos (1 min)**
```bash
make run-jf-ordenacao
```
Numerar os garfos e sempre pegar o de **menor número primeiro**. Quebra a condição 4 (espera circular). É a única linha que muda em relação à versão com deadlock.

**Passo 4 — Solução 2: garçom (1 min)**
```bash
make run-jf-garcom
```
Um semáforo contador em N−1 = 4 deixa só 4 filósofos disputarem garfos. Com 4 filósofos e 5 garfos, sobra um livre, então alguém sempre come. Todos continuam pegando esquerda e depois direita: **limita a concorrência, não muda a ordem.**

### Pergunta provável
- **Prevenir vs. detectar?** Ordenação e garçom previnem (evitam o deadlock). Monitor e grafo detectam (percebem depois que ocorreu).
- **O garçom reduz paralelismo?** Um pouco: só 4 competem, mas ainda dá para dois comerem ao mesmo tempo.

---

## 5. Leitores-Escritores (2,5 min)

### O problema
Um dado compartilhado. **Leitores** só leem; **escritores** alteram. Vários leitores ao mesmo tempo podem; o escritor precisa de **acesso exclusivo**. Um mutex simples seria correto, mas proibiria leitores simultâneos e desperdiçaria paralelismo.

### Passo a passo

**Passo 1 — Prioridade ao leitor**
```bash
make run-le-leitor
```
O **primeiro** leitor bloqueia os escritores e o **último** os libera; os do meio entram direto. Custo: se sempre chega leitor novo, o escritor sofre **starvation**.

**Passo 2 — Prioridade ao escritor**
```bash
make run-le-escritor
```
Um **portão** (`read_try`) barra leitores novos quando há escritor esperando. O escritor espera menos, mas agora os **leitores** esperam mais.

**Passo 3 — Comparar**
Mostrar as linhas finais de tempo médio de espera das duas execuções.

Frase-chave: **"Não existe solução neutra: priorizar um lado pode deixar o outro esperando. Eu escolho quem paga o preço."**

### Pergunta provável
- **Existe solução sem starvation?** Sim, uma versão *justa* (fair), com fila FIFO, mas ela reduz o paralelismo.

---

## 6. Qualidade e verificação (1 min)

```bash
make test     # 26 testes automatizados de corretude
make tsan     # ThreadSanitizer: procura data races
```

- Os testes incluem um **controle negativo**: as versões com deadlock **têm que** travar.
- O ThreadSanitizer achou uma race real em `prioridade_leitor.c` (o `printf` lia `read_count` fora do mutex), já corrigida.
- **Bug de portabilidade encontrado e corrigido:** no macOS, `sem_init` falha (`ENOSYS`) e o código não checava o retorno, então os semáforos eram no-ops e a exclusão mútua não existia. A correção está em [include/sem_compat.h](include/sem_compat.h) (mutex + variável de condição no macOS; `<semaphore.h>` nativo no Linux).

Lição para dizer: **um teste que só checa código de saída não prova exclusão mútua.**

---

## 7. Situação atual (30s)

| Item | Estado |
|---|---|
| Os 3 problemas, versões quebradas e corrigidas | Pronto |
| Detecção de deadlock (timeout e grafo) | Pronto |
| Testes automatizados + ThreadSanitizer | Pronto |
| Portabilidade macOS (`sem_compat.h`) | Pronto |
| Benchmark | Precisa ser **refeito** (CSVs antigos foram gerados com semáforos quebrados) |
| Valores reais do computador | Próximo passo |
| Interface desktop | Próximo passo |

---

## 8. Próximos passos de desenvolvimento

### Objetivo
Hoje as threads fazem trabalho **fictício** (somar itens, `usleep`). A próxima etapa troca isso por **valores reais da máquina** e mostra tudo em uma **interface desktop**.

### 8.1 Valores reais do computador

| Problema | Hoje | Proposta com dados reais |
|---|---|---|
| Produtor-Consumidor | Itens inteiros fictícios | **Produtores** leem métricas reais do sistema (uso de CPU por núcleo, memória, processos); **consumidores** processam/agregam. Alternativa: produtores leem linhas de um arquivo real. |
| Leitores-Escritores | Um inteiro compartilhado | Um **arquivo ou estrutura em memória real** (ex.: cache de métricas): escritores atualizam, leitores consultam. |
| Filósofos | Garfos abstratos | **Recursos reais** disputados por threads (ex.: arquivos/dispositivos), mostrando espera real e deadlock real. |

Fontes de dados no macOS/Linux: `sysctl`, `host_statistics` (macOS), `/proc` (Linux), `getrusage`, `ps`/`top`.
Também medir o que o próprio sistema reporta: número de núcleos, threads ativas, tempo de espera por lock, trocas de contexto.

### 8.2 Interface desktop

**Arquitetura sugerida (simples e separada):**

```
 núcleo em C (pthreads)  ──emite eventos JSON por linha──▶  interface desktop
 (pc, le, jf)                (stdout / pipe)                 (Python + Tkinter/PyQt)
```

- O núcleo em C continua sendo a implementação dos algoritmos e passa a imprimir **eventos estruturados** (ex.: `{"t":12.3,"thread":"produtor-2","evento":"esperando","recurso":"not_full"}`).
- A interface lê esse fluxo e desenha em tempo real.

**Telas planejadas:**
1. **Produtor-Consumidor:** barra do buffer (cheio/vazio), produtores e consumidores com estado (rodando/dormindo), contador de itens, botão **"com sincronização / sem sincronização"** para ver a race ao vivo.
2. **Leitores-Escritores:** quem está lendo/escrevendo agora, fila de espera, seletor de prioridade, **gráfico do tempo médio de espera** de leitor vs. escritor.
3. **Filósofos:** mesa circular com 5 filósofos e garfos coloridos por dono, **seta de espera** formando o ciclo, e alerta quando o grafo de espera acusa deadlock; seletor da solução (nenhuma / ordenação / garçom).
4. **Painel do sistema:** CPU por núcleo, memória e número de threads, em tempo real.

**Opções de tecnologia:**

| Opção | Prós | Contras |
|---|---|---|
| **Python + Tkinter** | Já vem com o Python, rápido de montar | Visual simples |
| **Python + PyQt/PySide** | Visual mais profissional, gráficos bons | Dependência a instalar |
| **Tauri / Electron** | Visual moderno | Mais pesado, mistura mais tecnologias |

Recomendação: **Python + Tkinter ou PyQt**, pela distância curta entre o C e o gráfico (o projeto já usa Python em `bench/plot.py`).

### 8.3 Ordem de trabalho sugerida

1. **Refazer o benchmark** com os semáforos corrigidos (`make bench`) e conferir os gráficos.
2. **Adicionar um teste de exclusão mútua** em Leitores-Escritores (nunca haver escritor ativo junto com leitor).
3. **Definir o formato dos eventos** (JSON por linha) e fazer o C emitir eventos.
4. **Primeira tela** (Produtor-Consumidor) lendo os eventos de um pipe.
5. **Integrar dados reais** do sistema como carga dos produtores.
6. **Telas de Leitores-Escritores e Filósofos.**
7. **Painel do sistema**, ajustes visuais, relatório final.

### 8.4 Riscos e cuidados
- **Portabilidade:** manter `sem_compat.h`; testar no macOS e, se possível, em Linux.
- **Sobrecarga do log:** emitir eventos demais pode alterar o comportamento das threads; amostrar ou usar buffer.
- **Medição honesta:** a interface não deve esconder o não determinismo; é o ponto da demonstração.

---

## 9. Perguntas e respostas rápidas

| Pergunta | Resposta curta |
|---|---|
| Por que o resultado muda a cada execução? | O escalonador intercala as threads de forma diferente. É a assinatura da race condition. |
| Deadlock vs. starvation? | No deadlock ninguém avança. Na starvation o sistema avança, mas alguém nunca é atendido. |
| Mutex vs. semáforo? | Mutex é binário e tem dono. Semáforo é um contador e qualquer thread pode fazer `post`. |
| Como sabe que não há deadlock nas soluções? | Argumento teórico (quebrou uma condição de Coffman), testes repetidos e ThreadSanitizer. |
| É simulação? | Não. São threads reais (`pthread_create`) disputando variáveis reais. O trabalho de cada thread é que é fictício, e é isso que o próximo passo substitui. |

---

## 10. Checklist antes de apresentar

- [ ] `make` compila sem erros
- [ ] Cada demo rodada uma vez (saber a duração)
- [ ] **Não** rodar `make clean` antes (apaga os CSVs do benchmark)
- [ ] Fonte do terminal grande
- [ ] Plano B: saída do `make test` pronta para mostrar
- [ ] Definir o que dizer sobre o que falta (seção 7)
