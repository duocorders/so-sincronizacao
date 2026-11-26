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
 *
 * ===================== ROTEIRO DE FALA (apresentação) =====================
 * 1. Solução de PREVENÇÃO: ataca a condição (d) de Coffman, espera circular.
 * 2. A regra: numere os garfos 0..4 e sempre pegue primeiro o de MENOR
 *    número. Só o filósofo 4 muda de ordem (garfos 4 e 0 -> pega 0 antes).
 * 3. Por que funciona: para haver ciclo, alguém teria de segurar um garfo
 *    de número maior esperando um menor, e a regra proíbe isso. Sempre há
 *    alguém que consegue os dois garfos.
 * 4. Vantagem: não precisa de nenhum componente extra. Custo: exige que
 *    todos os recursos tenham uma ordem global conhecida.
 * 5. Mostre a saída e compare com versao_deadlock.c: o código é quase igual,
 *    só mudou a ordem dos locks.
 * ==========================================================================
 */

#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include "trace.h"
#include <unistd.h>

#define NUM_FILOSOFOS 5
#define REFEICOES     5

pthread_mutex_t garfo[NUM_FILOSOFOS];
volatile int refeicoes_concluidas[NUM_FILOSOFOS];

void *filosofo(void *arg) {
    int id = *(int *)arg;
    int esquerdo = id;
    int direito  = (id + 1) % NUM_FILOSOFOS;

    /*  ESTA é a única linha que muda em relação ao deadlock.
     * Ordem global de aquisição = sem ciclo possível. */
    /* pega sempre o de menor indice primeiro -> quebra espera circular */
    int primeiro = (esquerdo < direito) ? esquerdo : direito;
    int segundo  = (esquerdo < direito) ? direito  : esquerdo;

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
