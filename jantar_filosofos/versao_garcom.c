/*
 * JANTAR DOS FILÓSOFOS — SOLUÇÃO DO "GARÇOM" (prevenção)
 *
 * O garçom é um semáforo CONTADOR iniciado em N-1 = 4: só 4 dos 5 filósofos
 * disputam garfos ao mesmo tempo. 4 filósofos e 5 garfos => sempre sobra um
 * garfo livre (casa dos pombos), alguém come e libera; o ciclo nunca fecha.
 * Diferente da ordenação: não muda a ORDEM (todos pegam esquerda e depois
 * direita), limita a CONCORRÊNCIA.
 */
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include "trace.h"
#include "sem_compat.h"

#define NUM_FILOSOFOS 5
#define REFEICOES     5

pthread_mutex_t garfo[NUM_FILOSOFOS];
sem_t garcom;   /* no máximo NUM_FILOSOFOS - 1 filósofos tentando comer */
int refeicoes_concluidas[NUM_FILOSOFOS];

void *filosofo(void *arg) {
    int id = (int)(long)arg;
    int esquerdo = id, direito = (id + 1) % NUM_FILOSOFOS;

    for (int r = 0; r < REFEICOES; r++) {
        printf("Filosofo %d esta pensando...\n", id);
        TRACE("PENSA F%d", id);
        usleep(1000 + rand() % 3000);
        TRACE("FOME F%d", id);

        TRACE("GARCOM_ESPERA F%d", id);
        sem_wait(&garcom);              /* se já há 4 disputando, o 5º espera ANTES de pegar garfo */
        TRACE("GARCOM_ENTRA F%d", id);

        TRACE("ESPERA F%d %d", id, esquerdo);
        pthread_mutex_lock(&garfo[esquerdo]);
        TRACE("PEGA F%d %d", id, esquerdo);
        TRACE("ESPERA F%d %d", id, direito);
        pthread_mutex_lock(&garfo[direito]);
        TRACE("PEGA F%d %d", id, direito);

        TRACE("COME F%d", id);
        printf("Filosofo %d esta COMENDO (refeicao %d/%d)\n", id, r + 1, REFEICOES);
        usleep(2000 + rand() % 3000);

        pthread_mutex_unlock(&garfo[direito]);
        TRACE("SOLTA F%d %d", id, direito);
        pthread_mutex_unlock(&garfo[esquerdo]);
        TRACE("SOLTA F%d %d", id, esquerdo);

        sem_post(&garcom);              /* libera a vaga */
        TRACE("GARCOM_SAI F%d", id);
        refeicoes_concluidas[id]++;
    }
    TRACE("FIM F%d", id);
    return NULL;
}

int main(void) {
    pthread_t filosofos[NUM_FILOSOFOS];
    srand(1);
    printf("=== JANTAR DOS FILOSOFOS — SOLUCAO DO GARCOM ===\n");
    printf("%d filosofos, no maximo %d tentando pegar garfos ao mesmo tempo\n\n",
           NUM_FILOSOFOS, NUM_FILOSOFOS - 1);

    sem_init(&garcom, 0, NUM_FILOSOFOS - 1);
    for (int i = 0; i < NUM_FILOSOFOS; i++) pthread_mutex_init(&garfo[i], NULL);
    for (long i = 0; i < NUM_FILOSOFOS; i++) pthread_create(&filosofos[i], NULL, filosofo, (void *)i);
    for (int i = 0; i < NUM_FILOSOFOS; i++) pthread_join(filosofos[i], NULL);

    printf("\n---------------------------------------------------------\n");
    printf("Todos os filosofos terminaram sem deadlock!\n");
    for (int i = 0; i < NUM_FILOSOFOS; i++) printf("  Filosofo %d comeu %d vezes\n", i, refeicoes_concluidas[i]);
    return 0;
}
