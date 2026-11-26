/*
 * PRODUTOR-CONSUMIDOR — VERSÃO CORRIGIDA (mutex + condition variables)
 * ---------------------------------------------------------------------
 * Mesma lógica da versão quebrada, mas agora toda a seção crítica
 * (acesso a buffer, in, out, count e às estatísticas) é protegida por
 * um mutex. Duas variáveis de condição evitam "busy waiting":
 *
 *   - not_full : produtor dorme aqui quando o buffer está cheio
 *   - not_empty: consumidor dorme aqui quando o buffer está vazio
 *
 * Quando os produtores terminam, o main sinaliza "producers_done" e
 * acorda todo mundo (broadcast) para que os consumidores percebam que
 * não virá mais nada e possam encerrar de forma limpa.
 *
 * O que observar na saída:
 *  - total_produced e total_consumed batem exatamente com o valor
 *    esperado, TODA vez que você rodar o programa.
 *  - sum_produced == sum_consumed sempre.
 *  - count final sempre 0.
 *  - Rode várias vezes: o resultado é sempre o mesmo (determinístico).
 *
 * ===================== ROTEIRO DE FALA (apresentação) =====================
 * Dois problemas, duas ferramentas:
 *   - EXCLUSÃO MÚTUA   -> mutex: só uma thread mexe no buffer por vez.
 *   - ESPERA POR CONDIÇÃO -> variáveis de condição: o produtor dorme se o
 *     buffer está cheio, o consumidor dorme se está vazio (sem gastar CPU).
 * Frase-chave: "O mutex protege os dados, a variável de condição coordena
 * quem espera o quê."
 * Perguntas prováveis:
 *   - Por que "while" e não "if" no cond_wait? Porque a thread pode acordar
 *     sem motivo (spurious wakeup) ou outra thread pode ter pego o item
 *     antes. Sempre re-checa a condição ao acordar.
 *   - Por que cond_wait recebe o mutex? Ele solta o mutex e dorme de forma
 *     atômica; ao acordar, pega o mutex de volta.
 *   - Alternativa clássica: 3 semáforos (empty, full e um mutex).
 * ==========================================================================
 */

#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include "trace.h"

#define BUFFER_SIZE        5
#define NUM_PRODUCERS      4
#define NUM_CONSUMERS      4
#define ITEMS_PER_PRODUCER 20000

int buffer[BUFFER_SIZE];
int in = 0, out = 0, count = 0;

long total_produced = 0;
long total_consumed = 0;
long sum_produced    = 0;
long sum_consumed    = 0;

int producers_active = NUM_PRODUCERS; /* quantos produtores ainda não terminaram */

pthread_mutex_t mutex      = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t  not_full   = PTHREAD_COND_INITIALIZER;
pthread_cond_t  not_empty  = PTHREAD_COND_INITIALIZER;

typedef struct {
    int id;
} thread_arg_t;

void *producer(void *arg) {
    int id = ((thread_arg_t *)arg)->id;

    for (int i = 1; i <= ITEMS_PER_PRODUCER; i++) {
        int item = id * 1000000 + i;

        /*  Entra na seção crítica. A partir daqui só eu mexo no buffer. */
        pthread_mutex_lock(&mutex);
        /*  "while" e não "if": re-checa a condição toda vez que acorda. */
        while (count == BUFFER_SIZE) {
            TRACE("DORME P%d not_full", id);
            pthread_cond_wait(&not_full, &mutex); /* dorme até haver espaço */
            TRACE("ACORDA P%d", id);
        }

        buffer[in] = item;
        in = (in + 1) % BUFFER_SIZE;
        count++;
        total_produced++;
        sum_produced += item;
        TRACE("PUT P%d %d %d %d", id, (in + BUFFER_SIZE - 1) % BUFFER_SIZE, item, count);

        /*  Acabei de colocar um item: avisa um consumidor que pode
         * estar dormindo esperando o buffer deixar de ficar vazio. */
        pthread_cond_signal(&not_empty); /* acorda um consumidor */
        pthread_mutex_unlock(&mutex);
    }

    pthread_mutex_lock(&mutex);
    producers_active--;
    TRACE("FIM P%d", id);
    if (producers_active == 0) {
        pthread_cond_broadcast(&not_empty); /* acorda todos os consumidores */
    }
    pthread_mutex_unlock(&mutex);

    return NULL;
}

void *consumer(void *arg) {
    static int proximo_consumidor = 0;
    int cid = __sync_add_and_fetch(&proximo_consumidor, 1); /* só identifica a thread no trace */
    (void)cid;
    (void)arg;
    while (1) {
        pthread_mutex_lock(&mutex);
        while (count == 0 && producers_active > 0) {
            TRACE("DORME C%d not_empty", cid);
            pthread_cond_wait(&not_empty, &mutex); /* dorme até haver item */
            TRACE("ACORDA C%d", cid);
        }

        /*  Condição de término: sem itens E sem produtores ativos.
         * Sem isso, os consumidores dormiriam para sempre no final. */
        if (count == 0 && producers_active == 0) {
            /* Não há mais nada e ninguém vai produzir mais nada: encerra. */
            pthread_mutex_unlock(&mutex);
            TRACE("FIM C%d", cid);
            break;
        }

        int item = buffer[out];
        out = (out + 1) % BUFFER_SIZE;
        count--;
        total_consumed++;
        sum_consumed += item;
        TRACE("GET C%d %d %d %d", cid, (out + BUFFER_SIZE - 1) % BUFFER_SIZE, item, count);

        pthread_cond_signal(&not_full); /* acorda um produtor */
        pthread_mutex_unlock(&mutex);
    }
    return NULL;
}

int main(void) {
    pthread_t producers[NUM_PRODUCERS];
    pthread_t consumers[NUM_CONSUMERS];
    thread_arg_t producer_args[NUM_PRODUCERS];

    printf("=== PRODUTOR-CONSUMIDOR — VERSAO CORRIGIDA (mutex + cond) ===\n");
    printf("Produtores: %d | Consumidores: %d | Itens/produtor: %d\n",
           NUM_PRODUCERS, NUM_CONSUMERS, ITEMS_PER_PRODUCER);
    printf("Total esperado: %d\n\n",
           NUM_PRODUCERS * ITEMS_PER_PRODUCER);

    for (int i = 0; i < NUM_PRODUCERS; i++) {
        producer_args[i].id = i + 1;
        pthread_create(&producers[i], NULL, producer, &producer_args[i]);
    }
    for (int i = 0; i < NUM_CONSUMERS; i++) {
        pthread_create(&consumers[i], NULL, consumer, NULL);
    }

    for (int i = 0; i < NUM_PRODUCERS; i++) pthread_join(producers[i], NULL);
    for (int i = 0; i < NUM_CONSUMERS; i++) pthread_join(consumers[i], NULL);

    long esperado = (long)NUM_PRODUCERS * ITEMS_PER_PRODUCER;

    printf("---------------------------------------------------------\n");
    printf("RESULTADOS:\n");
    printf("  total_produced (esperado %ld) .......... %ld\n", esperado, total_produced);
    printf("  total_consumed (esperado %ld) .......... %ld\n", esperado, total_consumed);
    printf("  sum_produced ............................ %ld\n", sum_produced);
    printf("  sum_consumed ............................ %ld\n", sum_consumed);
    printf("  count final (esperado 0) ................ %d\n", count);
    printf("---------------------------------------------------------\n");
    printf("Rode varias vezes: o resultado e sempre identico.\n");
    printf("TOTAL_PRODUZIDO=%ld TOTAL_CONSUMIDO=%ld SUM_PRODUZIDO=%ld SUM_CONSUMIDO=%ld\n",
           total_produced, total_consumed, sum_produced, sum_consumed);

    pthread_mutex_destroy(&mutex);
    pthread_cond_destroy(&not_full);
    pthread_cond_destroy(&not_empty);

    return 0;
}
