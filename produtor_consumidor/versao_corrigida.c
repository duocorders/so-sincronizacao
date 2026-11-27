/*
 * PRODUTOR-CONSUMIDOR — VERSÃO CORRIGIDA (mutex + condition variables)
 *
 * Mesma lógica da versão quebrada, mas:
 *   - mutex      -> EXCLUSÃO MÚTUA: só uma thread mexe no buffer por vez;
 *   - not_full   -> produtor dorme aqui com o buffer cheio;
 *   - not_empty  -> consumidor dorme aqui com o buffer vazio.
 * "O mutex protege os dados, a variável de condição coordena quem espera o quê."
 * Resultado sempre exato e idêntico em toda execução.
 */
#include <stdio.h>
#include <pthread.h>
#include "trace.h"

#define BUFFER_SIZE        5
#define NUM_PRODUCERS      4
#define NUM_CONSUMERS      4
#define ITEMS_PER_PRODUCER 20000

int buffer[BUFFER_SIZE];
int in = 0, out = 0, count = 0;
long total_produced = 0, total_consumed = 0;
long sum_produced = 0, sum_consumed = 0;
int producers_active = NUM_PRODUCERS;   /* quantos produtores ainda não terminaram */

pthread_mutex_t mutex     = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t  not_full  = PTHREAD_COND_INITIALIZER;
pthread_cond_t  not_empty = PTHREAD_COND_INITIALIZER;

void *producer(void *arg) {
    int id = (int)(long)arg;
    for (int i = 1; i <= ITEMS_PER_PRODUCER; i++) {
        int item = id * 1000000 + i;

        pthread_mutex_lock(&mutex);
        /* "while" e não "if": ao acordar (inclusive sem motivo), re-checa. */
        while (count == BUFFER_SIZE) {
            TRACE("DORME P%d not_full", id);
            pthread_cond_wait(&not_full, &mutex);   /* solta o mutex e dorme, atomicamente */
            TRACE("ACORDA P%d", id);
        }
        int pos = in;
        buffer[pos] = item;
        in = (in + 1) % BUFFER_SIZE;
        count++;
        total_produced++;
        sum_produced += item;
        TRACE("PUT P%d %d %d %d", id, pos, item, count);
        pthread_cond_signal(&not_empty);            /* acorda um consumidor */
        pthread_mutex_unlock(&mutex);
    }

    pthread_mutex_lock(&mutex);
    TRACE("FIM P%d", id);
    if (--producers_active == 0) pthread_cond_broadcast(&not_empty);  /* acorda todos para encerrarem */
    pthread_mutex_unlock(&mutex);
    return NULL;
}

void *consumer(void *arg) {
    int id = (int)(long)arg;
    for (;;) {
        pthread_mutex_lock(&mutex);
        while (count == 0 && producers_active > 0) {
            TRACE("DORME C%d not_empty", id);
            pthread_cond_wait(&not_empty, &mutex);
            TRACE("ACORDA C%d", id);
        }
        /* Término: sem itens E sem produtores. Sem isso, dormiria para sempre. */
        if (count == 0) {
            pthread_mutex_unlock(&mutex);
            TRACE("FIM C%d", id);
            return NULL;
        }
        int pos = out;
        int item = buffer[pos];
        out = (out + 1) % BUFFER_SIZE;
        count--;
        total_consumed++;
        sum_consumed += item;
        TRACE("GET C%d %d %d %d", id, pos, item, count);
        pthread_cond_signal(&not_full);             /* acorda um produtor */
        pthread_mutex_unlock(&mutex);
    }
}

int main(void) {
    pthread_t prod[NUM_PRODUCERS], cons[NUM_CONSUMERS];
    long esperado = (long)NUM_PRODUCERS * ITEMS_PER_PRODUCER;

    printf("=== PRODUTOR-CONSUMIDOR — VERSAO CORRIGIDA (mutex + cond) ===\n");
    printf("Produtores: %d | Consumidores: %d | Itens/produtor: %d\n",
           NUM_PRODUCERS, NUM_CONSUMERS, ITEMS_PER_PRODUCER);
    printf("Total esperado: %ld\n\n", esperado);

    for (long i = 0; i < NUM_PRODUCERS; i++) pthread_create(&prod[i], NULL, producer, (void *)(i + 1));
    for (long i = 0; i < NUM_CONSUMERS; i++) pthread_create(&cons[i], NULL, consumer, (void *)(i + 1));
    for (int i = 0; i < NUM_PRODUCERS; i++) pthread_join(prod[i], NULL);
    for (int i = 0; i < NUM_CONSUMERS; i++) pthread_join(cons[i], NULL);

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
    return 0;
}
