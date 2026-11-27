/*
 * PRODUTOR-CONSUMIDOR — VERSÃO QUEBRADA (sem sincronização)
 *
 * Produtores e consumidores mexem em buffer, in, out e count SEM lock.
 * "count++" são 3 passos (ler, somar, escrever): duas threads intercalando
 * perdem atualizações -> RACE CONDITION. Threads reais, então cada execução
 * dá um resultado diferente (não determinismo = assinatura da race).
 * Compare com versao_corrigida.c.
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

/* Estatísticas compartilhadas, todas atualizadas SEM proteção de propósito */
long total_produced = 0, total_consumed = 0;
long sum_produced = 0, sum_consumed = 0;
long overflow_events = 0;   /* produziu com buffer cheio */
long underflow_events = 0;  /* consumiu com buffer vazio */

void *producer(void *arg) {
    int id = (int)(long)arg;
    for (int i = 1; i <= ITEMS_PER_PRODUCER; i++) {
        int item = id * 1000000 + i;            /* valor único e identificável */
        if (count >= BUFFER_SIZE) overflow_events++;

        /* SEÇÃO CRÍTICA SEM PROTEÇÃO: duas threads podem ler o mesmo "in"
         * (um item sobrescreve o outro) e count++ perde incrementos. */
        int pos = in;
        buffer[pos] = item;
        in = (in + 1) % BUFFER_SIZE;
        count++;
        TRACE("PUT P%d %d %d %d", id, pos, item, count);
        total_produced++;
        sum_produced += item;
    }
    TRACE("FIM P%d", id);
    return NULL;
}

void *consumer(void *arg) {
    int id = (int)(long)arg;
    for (int i = 0; i < NUM_PRODUCERS * ITEMS_PER_PRODUCER / NUM_CONSUMERS; i++) {
        if (count <= 0) underflow_events++;     /* vazio, mas ninguém espera: lê lixo */

        /* SEÇÃO CRÍTICA SEM PROTEÇÃO */
        int pos = out;
        int item = buffer[pos];
        out = (out + 1) % BUFFER_SIZE;
        count--;
        TRACE("GET C%d %d %d %d", id, pos, item, count);
        total_consumed++;
        sum_consumed += item;
    }
    TRACE("FIM C%d", id);
    return NULL;
}

int main(void) {
    pthread_t prod[NUM_PRODUCERS], cons[NUM_CONSUMERS];
    long esperado = (long)NUM_PRODUCERS * ITEMS_PER_PRODUCER;

    printf("=== PRODUTOR-CONSUMIDOR — VERSAO QUEBRADA (sem lock) ===\n");
    printf("Produtores: %d | Consumidores: %d | Itens/produtor: %d\n",
           NUM_PRODUCERS, NUM_CONSUMERS, ITEMS_PER_PRODUCER);
    printf("Total esperado: %ld\n\n", esperado);

    for (long i = 0; i < NUM_PRODUCERS; i++) pthread_create(&prod[i], NULL, producer, (void *)(i + 1));
    for (long i = 0; i < NUM_CONSUMERS; i++) pthread_create(&cons[i], NULL, consumer, (void *)(i + 1));
    for (int i = 0; i < NUM_PRODUCERS; i++) pthread_join(prod[i], NULL);
    for (int i = 0; i < NUM_CONSUMERS; i++) pthread_join(cons[i], NULL);

    printf("---------------------------------------------------------\n");
    printf("RESULTADOS:\n");
    printf("  total_produced (esperado %ld) .......... %ld  %s\n", esperado, total_produced,
           total_produced != esperado ? "<-- INCONSISTENTE!" : "");
    printf("  total_consumed (esperado %ld) .......... %ld  %s\n", esperado, total_consumed,
           total_consumed != esperado ? "<-- INCONSISTENTE!" : "");
    printf("  sum_produced ............................ %ld\n", sum_produced);
    printf("  sum_consumed ............................ %ld  %s\n", sum_consumed,
           sum_produced != sum_consumed ? "<-- NAO BATE COM sum_produced!" : "");
    printf("  count final (esperado 0) ................ %d  %s\n", count,
           count != 0 ? "<-- BUFFER FICOU INCONSISTENTE!" : "");
    printf("  overflow_events (tentativas c/ buffer cheio) %ld\n", overflow_events);
    printf("  underflow_events (tentativas c/ buffer vazio) %ld\n", underflow_events);
    printf("---------------------------------------------------------\n");
    printf("Rode este programa varias vezes: os numeros mudam a cada\n");
    printf("execucao. Isso e a race condition em acao.\n");
    return 0;
}
