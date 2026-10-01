/*
 * JANTAR DOS FILÓSOFOS — SOLUÇÃO POR ORDENAÇÃO DE RECURSOS
 * -------------------------------------------------------------
 * A única mudança em relação à versão com deadlock: em vez de todo
 * mundo pegar "esquerda depois direita", cada filósofo pega primeiro
 * o garfo de MENOR número entre os dois que ele precisa, e depois o
 * de maior número.
 *
 * Isso quebra a "espera circular" (uma das 4 condições necessárias
 * para deadlock): não existe mais um ciclo onde todo mundo segura um
 * recurso esperando o próximo, porque pelo menos um filósofo (o que
 * fecha o ciclo) vai tentar pegar o garfo de menor número primeiro,
 * que é o mesmo que seu vizinho já pegou — então ele espera, sem
 * travar ninguém.
 */

#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include <unistd.h>

#define NUM_FILOSOFOS 5
#define REFEICOES     5

pthread_mutex_t garfo[NUM_FILOSOFOS];
volatile int refeicoes_concluidas[NUM_FILOSOFOS];

void *filosofo(void *arg) {
    int id = *(int *)arg;
    int esquerdo = id;
    int direito  = (id + 1) % NUM_FILOSOFOS;

    /* pega sempre o de menor indice primeiro -> quebra espera circular */
    int primeiro = (esquerdo < direito) ? esquerdo : direito;
    int segundo  = (esquerdo < direito) ? direito  : esquerdo;

    for (int r = 0; r < REFEICOES; r++) {
        printf("Filosofo %d esta pensando...\n", id);
        usleep(1000 + rand() % 3000);

        pthread_mutex_lock(&garfo[primeiro]);
        pthread_mutex_lock(&garfo[segundo]);

        printf("Filosofo %d esta COMENDO (refeicao %d/%d) [garfos %d e %d]\n",
               id, r + 1, REFEICOES, esquerdo, direito);
        usleep(2000 + rand() % 3000);

        pthread_mutex_unlock(&garfo[segundo]);
        pthread_mutex_unlock(&garfo[primeiro]);

        refeicoes_concluidas[id]++;
    }
    return NULL;
}

int main(void) {
    pthread_t filosofos[NUM_FILOSOFOS];
    int ids[NUM_FILOSOFOS];

    srand(1);

    printf("=== JANTAR DOS FILOSOFOS — ORDENACAO DE RECURSOS ===\n");
    printf("%d filosofos, cada um tentando comer %d vezes\n\n",
           NUM_FILOSOFOS, REFEICOES);

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        pthread_mutex_init(&garfo[i], NULL);
        refeicoes_concluidas[i] = 0;
    }

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        ids[i] = i;
        pthread_create(&filosofos[i], NULL, filosofo, &ids[i]);
    }
    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        pthread_join(filosofos[i], NULL);
    }

    printf("\n---------------------------------------------------------\n");
    printf("Todos os filosofos terminaram sem deadlock!\n");
    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        printf("  Filosofo %d comeu %d vezes\n", i, refeicoes_concluidas[i]);
    }

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        pthread_mutex_destroy(&garfo[i]);
    }
    return 0;
}
