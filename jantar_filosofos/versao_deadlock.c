/*
 * JANTAR DOS FILÓSOFOS — VERSÃO COM DEADLOCK (de propósito)
 *
 * 5 filósofos, 5 garfos; cada um precisa dos DOIS vizinhos para comer.
 * Erro de projeto: TODOS pegam a ESQUERDA e depois a DIREITA. Se todos pegam
 * a esquerda juntos, ninguém consegue a direita -> espera circular.
 * Valem as 4 condições de Coffman: exclusão mútua, posse e espera,
 * não preempção e espera circular.
 *
 * A barreira + usleep(200000) não CRIAM o bug, só garantem que ele apareça
 * sempre na demo. Um monitor detecta por TIMEOUT (suspeita); a versão do
 * grafo detecta por ciclo (prova).
 */
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include "trace.h"
#include "barrier_compat.h"

#define NUM_FILOSOFOS    5
#define REFEICOES        3
#define TIMEOUT_SEGUNDOS 4   /* tempo sem terminar antes de acusar deadlock */

pthread_mutex_t garfo[NUM_FILOSOFOS];
pthread_barrier_t barreira_partida;   /* sincroniza a primeira tentativa de todos */

typedef enum { PENSANDO, COM_FOME, ESPERANDO_ESQUERDO, ESPERANDO_DIREITO, COMENDO } estado_t;
const char *NOME_ESTADO[] = { "pensando", "com fome", "esperando garfo ESQUERDO",
                              "esperando garfo DIREITO", "comendo" };
volatile estado_t estado[NUM_FILOSOFOS];
volatile int refeicoes_concluidas[NUM_FILOSOFOS];

void *filosofo(void *arg) {
    int id = (int)(long)arg;
    int esquerdo = id, direito = (id + 1) % NUM_FILOSOFOS;

    for (int r = 0; r < REFEICOES; r++) {
        estado[id] = PENSANDO;
        TRACE("PENSA F%d", id);
        usleep(1000 + rand() % 3000);
        estado[id] = COM_FOME;
        TRACE("FOME F%d", id);
        if (r == 0) pthread_barrier_wait(&barreira_partida);  /* todos atacam o esquerdo juntos */

        estado[id] = ESPERANDO_ESQUERDO;
        TRACE("ESPERA F%d %d", id, esquerdo);
        pthread_mutex_lock(&garfo[esquerdo]);   /* o erro: todos na mesma ordem */
        TRACE("PEGA F%d %d", id, esquerdo);
        if (r == 0) usleep(200000);             /* todos seguram o esquerdo -> fecha o ciclo */

        estado[id] = ESPERANDO_DIREITO;
        TRACE("ESPERA F%d %d", id, direito);
        pthread_mutex_lock(&garfo[direito]);    /* posse e espera: AQUI trava */
        TRACE("PEGA F%d %d", id, direito);

        estado[id] = COMENDO;
        TRACE("COME F%d", id);
        printf("Filosofo %d esta COMENDO (refeicao %d/%d)\n", id, r + 1, REFEICOES);
        usleep(2000 + rand() % 3000);

        pthread_mutex_unlock(&garfo[direito]);
        TRACE("SOLTA F%d %d", id, direito);
        pthread_mutex_unlock(&garfo[esquerdo]);
        TRACE("SOLTA F%d %d", id, esquerdo);
        refeicoes_concluidas[id]++;
    }
    TRACE("FIM F%d", id);
    return NULL;
}

int todos_terminaram(void) {
    for (int i = 0; i < NUM_FILOSOFOS; i++)
        if (refeicoes_concluidas[i] < REFEICOES) return 0;
    return 1;
}

void *monitor(void *arg) {
    (void)arg;
    for (int i = 0; i < TIMEOUT_SEGUNDOS * 2; i++) {
        usleep(500000);   /* checa a cada 0.5s */
        if (todos_terminaram()) {
            printf("\nTodos os filosofos terminaram de comer sem deadlock.\n");
            printf("(Se isso aconteceu, tente rodar de novo — com timing\n");
            printf("ligeiramente diferente o deadlock deve aparecer.)\n");
            exit(0);
        }
    }
    /* Heurística: lento não é travado. A versão do grafo resolve isso. */
    printf("\n=====================================================\n");
    printf("DEADLOCK DETECTADO apos %d segundos sem progresso!\n", TIMEOUT_SEGUNDOS);
    printf("=====================================================\n");
    printf("Estado de cada filosofo no momento do travamento:\n");
    for (int i = 0; i < NUM_FILOSOFOS; i++)
        printf("  Filosofo %d: %-28s | refeicoes concluidas: %d/%d\n",
               i, NOME_ESTADO[estado[i]], refeicoes_concluidas[i], REFEICOES);
    printf("\nRepare no padrao circular: cada filosofo consegue o garfo\n");
    printf("da esquerda e fica preso esperando o da direita, que esta\n");
    printf("nas maos do vizinho -- que por sua vez espera o proximo.\n");
    printf("Isso e espera circular, uma das 4 condicoes de deadlock.\n");
    exit(1);   /* as threads travadas nunca voltam; o SO libera tudo ao encerrar */
}

int main(void) {
    pthread_t filosofos[NUM_FILOSOFOS], monitor_thread;
    srand(1);
    printf("=== JANTAR DOS FILOSOFOS — VERSAO COM DEADLOCK ===\n");
    printf("%d filosofos, cada um tentando comer %d vezes\n\n", NUM_FILOSOFOS, REFEICOES);

    for (int i = 0; i < NUM_FILOSOFOS; i++) pthread_mutex_init(&garfo[i], NULL);
    pthread_barrier_init(&barreira_partida, NULL, NUM_FILOSOFOS);
    pthread_create(&monitor_thread, NULL, monitor, NULL);
    for (long i = 0; i < NUM_FILOSOFOS; i++) pthread_create(&filosofos[i], NULL, filosofo, (void *)i);

    pthread_join(monitor_thread, NULL);   /* sem join nos filósofos: o monitor encerra o processo */
    return 0;
}
