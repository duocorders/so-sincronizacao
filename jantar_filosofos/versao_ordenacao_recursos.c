/*
 * JANTAR DOS FILÓSOFOS — SOLUÇÃO POR ORDENAÇÃO DE RECURSOS (prevenção)
 *
 * Única mudança em relação a versao_deadlock.c: cada filósofo pega primeiro
 * o garfo de MENOR número. Só o filósofo 4 inverte (garfos 4 e 0 -> pega 0).
 * Ordem global de aquisição quebra a ESPERA CIRCULAR (condição d de Coffman):
 * ninguém segura um garfo maior esperando um menor, então o ciclo não fecha.
 */
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <pthread.h>
#include "trace.h"

#define NUM_FILOSOFOS 5
#define REFEICOES     5

pthread_mutex_t garfo[NUM_FILOSOFOS];
int refeicoes_concluidas[NUM_FILOSOFOS];

void *filosofo(void *arg) {
    int id = (int)(long)arg;
    int esquerdo = id, direito = (id + 1) % NUM_FILOSOFOS;
    /* ESTA é a linha que muda em relação ao deadlock: menor índice primeiro */
    int primeiro = esquerdo < direito ? esquerdo : direito;
    int segundo  = esquerdo < direito ? direito : esquerdo;

    for (int r = 0; r < REFEICOES; r++) {
        printf("Filosofo %d esta pensando...\n", id);
        TRACE("PENSA F%d", id);
        usleep(1000 + rand() % 3000);
        TRACE("FOME F%d", id);

        TRACE("ESPERA F%d %d", id, primeiro);
        pthread_mutex_lock(&garfo[primeiro]);
        TRACE("PEGA F%d %d", id, primeiro);
        TRACE("ESPERA F%d %d", id, segundo);
        pthread_mutex_lock(&garfo[segundo]);
        TRACE("PEGA F%d %d", id, segundo);

        TRACE("COME F%d", id);
        printf("Filosofo %d esta COMENDO (refeicao %d/%d) [garfos %d e %d]\n",
               id, r + 1, REFEICOES, esquerdo, direito);
        usleep(2000 + rand() % 3000);

        pthread_mutex_unlock(&garfo[segundo]);
        TRACE("SOLTA F%d %d", id, segundo);
        pthread_mutex_unlock(&garfo[primeiro]);
        TRACE("SOLTA F%d %d", id, primeiro);
        refeicoes_concluidas[id]++;
    }
    TRACE("FIM F%d", id);
    return NULL;
}

int main(void) {
    pthread_t filosofos[NUM_FILOSOFOS];
    srand(1);
    printf("=== JANTAR DOS FILOSOFOS — ORDENACAO DE RECURSOS ===\n");
    printf("%d filosofos, cada um tentando comer %d vezes\n\n", NUM_FILOSOFOS, REFEICOES);

    for (int i = 0; i < NUM_FILOSOFOS; i++) pthread_mutex_init(&garfo[i], NULL);
    for (long i = 0; i < NUM_FILOSOFOS; i++) pthread_create(&filosofos[i], NULL, filosofo, (void *)i);
    for (int i = 0; i < NUM_FILOSOFOS; i++) pthread_join(filosofos[i], NULL);

    printf("\n---------------------------------------------------------\n");
    printf("Todos os filosofos terminaram sem deadlock!\n");
    for (int i = 0; i < NUM_FILOSOFOS; i++) printf("  Filosofo %d comeu %d vezes\n", i, refeicoes_concluidas[i]);
    return 0;
}
