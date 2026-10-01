/*
 * JANTAR DOS FILÓSOFOS — SOLUÇÃO DO "GARÇOM" (semáforo mestre)
 * -------------------------------------------------------------
 * Ideia: um garçom (semáforo contável, inicializado em N-1) só deixa
 * no máximo N-1 filósofos tentarem pegar garfos ao mesmo tempo, de N
 * no total. Com no máximo N-1 filósofos "na disputa" simultaneamente,
 * é matematicamente impossível que todos fiquem travados em espera
 * circular — sempre sobra pelo menos um filósofo que consegue os dois
 * garfos e come, liberando-os depois para os próximos.
 *
 * Diferente da ordenação de recursos (que muda a ORDEM de aquisição),
 * essa solução mantém "esquerda depois direita" para todo mundo, mas
 * limita quantos podem competir ao mesmo tempo.
 */

#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include <semaphore.h>
#include <unistd.h>

#define NUM_FILOSOFOS 5
#define REFEICOES     5

pthread_mutex_t garfo[NUM_FILOSOFOS];
sem_t garcom; /* permite no maximo NUM_FILOSOFOS - 1 filosofos tentando comer */
volatile int refeicoes_concluidas[NUM_FILOSOFOS];

void *filosofo(void *arg) {
    int id = *(int *)arg;
    int esquerdo = id;
    int direito  = (id + 1) % NUM_FILOSOFOS;

    for (int r = 0; r < REFEICOES; r++) {
        printf("Filosofo %d esta pensando...\n", id);
        usleep(1000 + rand() % 3000);

        sem_wait(&garcom); /* pede permissao ao garcom para tentar comer */

        pthread_mutex_lock(&garfo[esquerdo]);
        pthread_mutex_lock(&garfo[direito]);

        printf("Filosofo %d esta COMENDO (refeicao %d/%d)\n", id, r + 1, REFEICOES);
        usleep(2000 + rand() % 3000);

        pthread_mutex_unlock(&garfo[direito]);
        pthread_mutex_unlock(&garfo[esquerdo]);

        sem_post(&garcom); /* libera a vaga para outro filosofo tentar */

        refeicoes_concluidas[id]++;
    }
    return NULL;
}

int main(void) {
    pthread_t filosofos[NUM_FILOSOFOS];
    int ids[NUM_FILOSOFOS];

    srand(1);

    printf("=== JANTAR DOS FILOSOFOS — SOLUCAO DO GARCOM ===\n");
    printf("%d filosofos, no maximo %d tentando pegar garfos ao mesmo tempo\n\n",
           NUM_FILOSOFOS, NUM_FILOSOFOS - 1);

    sem_init(&garcom, 0, NUM_FILOSOFOS - 1);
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
    sem_destroy(&garcom);
    return 0;
}
