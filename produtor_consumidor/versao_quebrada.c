/*
 * PRODUTOR-CONSUMIDOR — VERSÃO QUEBRADA (sem sincronização)
 * ----------------------------------------------------------
 * Objetivo didático: mostrar o que acontece quando múltiplas threads
 * acessam um buffer compartilhado (índices "in"/"out" e o contador
 * "count") sem nenhuma proteção (mutex/semáforo).
 *
 * O buffer em si nunca é acessado fora dos limites (os índices sempre
 * usam módulo), então o programa não trava nem dá segfault — mas os
 * incrementos/decrementos das variáveis compartilhadas são operações
 * "ler-modificar-escrever" que NÃO são atômicas. Quando duas threads
 * fazem isso ao mesmo tempo, uma atualização pode se perder.
 *
 * O que observar na saída:
 *  - total_produced (contador compartilhado, incrementado sem lock)
 *    quase sempre fica MENOR que o valor esperado
 *    (NUM_PRODUCERS * ITEMS_PER_PRODUCER).
 *  - sum_produced != sum_consumed: dados sendo sobrescritos ou lidos
 *    de forma inconsistente porque "in"/"out"/"count" colidem.
 *  - Rodar o programa várias vezes seguidas dá resultados DIFERENTES
 *    a cada execução — essa não-determinismo é a assinatura clássica
 *    de uma race condition.
 *
 * Compare esses números com a versão corrigida (versao_corrigida.c),
 * que deve sempre dar o resultado exato e igual em toda execução.
 *
 * ===================== ROTEIRO DE FALA (apresentação) =====================
 * 1. O problema: N produtores colocam itens num buffer de tamanho fixo (5)
 *    e N consumidores os retiram. O buffer, "in", "out" e "count" são
 *    compartilhados entre todas as threads.
 * 2. A causa: "count++" parece uma operação só, mas são 3 passos
 *    (ler, somar, escrever). Se duas threads intercalam esses passos, uma
 *    atualização se perde. Isso é uma RACE CONDITION.
 * 3. Não é simulação: são threads reais (pthread_create) rodando em
 *    paralelo nos núcleos da máquina. Por isso o resultado muda a cada
 *    execução (não determinismo = assinatura da race condition).
 * 4. Rode 2 ou 3 vezes e mostre que total_produced (esperado 80000) varia.
 * 5. Frase de transição: "Agora vejo a mesma lógica protegida por mutex e
 *    variáveis de condição" -> versao_corrigida.c
 * ==========================================================================
 */

#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include "trace.h"
#include <unistd.h>

#define BUFFER_SIZE        5
#define NUM_PRODUCERS      4
#define NUM_CONSUMERS      4
#define ITEMS_PER_PRODUCER 20000

int buffer[BUFFER_SIZE];
int in = 0, out = 0, count = 0;

/* Estatísticas compartilhadas, todas atualizadas SEM proteção de propósito */
long total_produced = 0;
long total_consumed = 0;
long sum_produced    = 0;
long sum_consumed    = 0;
long overflow_events  = 0;  /* tentativas de produzir com buffer cheio */
long underflow_events = 0;  /* tentativas de consumir com buffer vazio */

typedef struct {
    int id;
} thread_arg_t;

void *producer(void *arg) {
    int id = ((thread_arg_t *)arg)->id;

    for (int i = 1; i <= ITEMS_PER_PRODUCER; i++) {
        int item = id * 1000000 + i; /* valor único e identificável */

        if (count >= BUFFER_SIZE) {
            overflow_events++;
            /* mesmo "cheio", nada impede a race de continuar abaixo */
        }

        /* SEÇÃO CRÍTICA SEM PROTEÇÃO
         * Aqui duas threads podem ler o mesmo "in" e escrever na
         * mesma posição (um item sobrescreve o outro), e "count++" perde
         * incrementos. Nada impede ninguém de entrar ao mesmo tempo. */
        buffer[in] = item;
        in = (in + 1) % BUFFER_SIZE;
        count++;
        TRACE("PUT P%d %d %d %d", id, (in + BUFFER_SIZE - 1) % BUFFER_SIZE, item, count);

        total_produced++;
        sum_produced += item;
        /* FIM DA SEÇÃO CRÍTICA */
    }
    TRACE("FIM P%d", id);
    return NULL;
}

void *consumer(void *arg) {
    static int proximo_consumidor = 0;
    int cid = __sync_add_and_fetch(&proximo_consumidor, 1); /* só identifica a thread no trace */
    (void)cid;
    (void)arg;
    int attempts = (NUM_PRODUCERS * ITEMS_PER_PRODUCER) / NUM_CONSUMERS;

    for (int i = 0; i < attempts; i++) {
        /* Buffer vazio e o consumidor segue em frente do mesmo
         * jeito: lê lixo. Sem sincronização por condição, ninguém espera. */
        if (count <= 0) {
            underflow_events++;
        }

        /* SEÇÃO CRÍTICA SEM PROTEÇÃO */
        int item = buffer[out];
        out = (out + 1) % BUFFER_SIZE;
        count--;
        TRACE("GET C%d %d %d %d", cid, (out + BUFFER_SIZE - 1) % BUFFER_SIZE, item, count);

        total_consumed++;
        sum_consumed += item;
        /* FIM DA SEÇÃO CRÍTICA */
    }
    TRACE("FIM C%d", cid);
    return NULL;
}

int main(void) {
    pthread_t producers[NUM_PRODUCERS];
    pthread_t consumers[NUM_CONSUMERS];
    thread_arg_t producer_args[NUM_PRODUCERS];

    printf("=== PRODUTOR-CONSUMIDOR — VERSAO QUEBRADA (sem lock) ===\n");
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
    printf("  total_produced (esperado %ld) .......... %ld  %s\n",
           esperado, total_produced,
           total_produced != esperado ? "<-- INCONSISTENTE!" : "");
    printf("  total_consumed (esperado %ld) .......... %ld  %s\n",
           esperado, total_consumed,
           total_consumed != esperado ? "<-- INCONSISTENTE!" : "");
    printf("  sum_produced ............................ %ld\n", sum_produced);
    printf("  sum_consumed ............................ %ld  %s\n",
           sum_consumed,
           sum_produced != sum_consumed ? "<-- NAO BATE COM sum_produced!" : "");
    printf("  count final (esperado 0) ................ %d  %s\n",
           count, count != 0 ? "<-- BUFFER FICOU INCONSISTENTE!" : "");
    printf("  overflow_events (tentativas c/ buffer cheio) %ld\n", overflow_events);
    printf("  underflow_events (tentativas c/ buffer vazio) %ld\n", underflow_events);
    printf("---------------------------------------------------------\n");
    printf("Rode este programa varias vezes: os numeros mudam a cada\n");
    printf("execucao. Isso e a race condition em acao.\n");

    return 0;
}
