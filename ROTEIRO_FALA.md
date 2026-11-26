# Roteiro de Fala — Checkpoint (≈10 min)

Legenda: **▶ RODAR** = comando no terminal · **👁 MOSTRAR** = abrir arquivo/tela · 🗣 = fala

---

## [0:00] Abertura

🗣 "Bom dia. Meu trabalho implementa, em C com pthreads, os três problemas clássicos de sincronização: Produtor-Consumidor, Leitores-Escritores e Jantar dos Filósofos."

🗣 "Para cada um fiz uma versão que mostra o problema e uma ou mais que o resolvem. São threads reais do sistema operacional rodando nesta máquina, não uma simulação."

👁 Mostrar a árvore de pastas.

---

## [0:30] Produtor-Consumidor

🗣 "Primeiro problema: vários produtores colocam itens num buffer de 5 posições e vários consumidores os retiram. O buffer e os contadores são compartilhados."

▶ `make run-pc-quebrada`

🗣 "Esta versão não tem nenhuma proteção. O esperado eram 80 mil itens, mas saiu um número menor. As somas também não batem."

▶ `make run-pc-quebrada` (de novo)

🗣 "Rodando outra vez, o número mudou. Esse não determinismo é a assinatura de uma race condition."

🗣 "A causa: `count++` parece uma operação, mas são três passos, ler, somar e escrever. Duas threads se intercalam e uma atualização se perde."

▶ `make run-pc-corrigida`

🗣 "Na versão corrigida o resultado é sempre 80 mil e as somas batem."

👁 Abrir `versao_corrigida.c`, mostrar o `lock` e o `while` com `cond_wait`.

🗣 "Uso um mutex para a exclusão mútua e variáveis de condição para esperar: o produtor dorme se o buffer está cheio, o consumidor se está vazio. Uso `while` e não `if` porque a thread pode acordar sem motivo, então preciso re-checar a condição."

🗣 "Resumindo: o mutex protege os dados, a variável de condição coordena quem espera o quê."

---

## [3:00] Jantar dos Filósofos

🗣 "Segundo problema: cinco filósofos, cinco garfos, e cada um precisa dos dois garfos vizinhos para comer."

▶ `make run-jf-deadlock`

🗣 "Aqui todos pegam o garfo da esquerda e depois tentam o da direita. O programa trava: cada um segura um garfo esperando o do vizinho. Isso é um deadlock."

🗣 "Para haver deadlock precisam valer quatro condições, as de Coffman: exclusão mútua, posse e espera, não preempção e espera circular. Para evitar, basta quebrar uma."

🗣 "Um detalhe de honestidade: usei uma barreira para o deadlock aparecer sempre na demonstração. O bug real é todos pegarem a esquerda primeiro."

▶ `make run-jf-deadlock-grafo`

🗣 "Nesta versão o deadlock é detectado de forma rigorosa. Monto um grafo em que a aresta A→B significa que A espera um garfo de B. Um ciclo no grafo é um deadlock. Timeout é suspeita, ciclo é prova."

▶ `make run-jf-ordenacao`

🗣 "Primeira solução: numerar os garfos e pegar sempre o de menor número primeiro. Isso quebra a espera circular. É a única linha que muda em relação à versão com deadlock."

▶ `make run-jf-garcom`

🗣 "Segunda solução: um garçom, que é um semáforo em 4, deixa só 4 filósofos disputarem os garfos. Com 4 filósofos e 5 garfos sempre sobra um livre. Aqui eu não mudo a ordem, limito a concorrência."

---

## [7:00] Leitores-Escritores

🗣 "Terceiro problema: um dado compartilhado, com leitores que só leem e escritores que alteram. Vários leitores ao mesmo tempo podem, mas o escritor precisa de acesso exclusivo."

▶ `make run-le-leitor`

🗣 "Nesta variante o primeiro leitor bloqueia os escritores e o último os libera. Leitores novos entram sem esperar, então um escritor pode sofrer starvation."

▶ `make run-le-escritor`

🗣 "Nesta, um portão barra leitores novos quando há escritor esperando. O escritor espera menos, mas agora os leitores esperam mais."

👁 Apontar as duas linhas de tempo médio de espera.

🗣 "Não existe solução neutra. Priorizar um lado deixa o outro esperando. Eu escolho quem paga o preço."

---

## [8:30] Qualidade

▶ `make test`

🗣 "Tenho 26 testes automatizados, inclusive um controle negativo: as versões com deadlock têm que travar."

🗣 "Rodei também o ThreadSanitizer, que achou uma race real num `printf` que lia uma variável fora do mutex. Já corrigi."

🗣 "Descobri ainda que, no macOS, o `sem_init` falha, e o código não checava o retorno. Os semáforos não faziam nada. Criei uma camada de compatibilidade para corrigir isso."

---

## [9:15] Próximos passos

🗣 "Hoje o trabalho das threads é fictício. O próximo passo é usar valores reais do computador: por exemplo, produtores lendo métricas de CPU e memória, e leitores e escritores sobre dados reais."

🗣 "Também vou criar uma interface desktop. O núcleo em C emite eventos e uma interface em Python os mostra em tempo real: o buffer enchendo, a mesa dos filósofos com o ciclo de espera, e os tempos de espera de leitores e escritores."

🗣 "Antes disso, vou refazer o benchmark, porque os dados antigos foram gerados com os semáforos quebrados."

---

## [9:45] Encerramento

🗣 "Resumindo: cada problema ensina um perigo diferente da concorrência. No Produtor-Consumidor, corrupção de dados. Nos Filósofos, travamento. Nos Leitores-Escritores, injustiça. Fico à disposição para perguntas."

---

## Respostas para dúvidas

- **Por que o resultado muda?** O escalonador intercala as threads de forma diferente a cada vez.
- **Deadlock vs. starvation?** No deadlock ninguém avança. Na starvation o sistema avança, mas alguém nunca é atendido.
- **Mutex vs. semáforo?** Mutex é binário e tem dono. Semáforo é um contador.
- **É simulação?** Não. As threads são reais; o que é fictício é o trabalho que cada uma faz, e é isso que o próximo passo muda.

## Se algo der errado
- Demo não funciona: mostrar a saída do `make test`.
- Deadlock demora: aguardar ~4 s, ou Ctrl+C.
- **Não** rodar `make clean` antes (apaga os CSVs do benchmark).
