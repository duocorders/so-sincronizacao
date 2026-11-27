/*
 * JANTAR DOS FILÓSOFOS — DETECÇÃO DE DEADLOCK POR GRAFO DE ESPERA
 *
 * Mesma armadilha de versao_deadlock.c, mas em vez de timeout montamos o
 * grafo de espera (wait-for graph): nós = filósofos, aresta A -> B = "A espera
 * um garfo que B segura". Ciclo no grafo = espera circular = deadlock.
 *   dono[g]           -> filósofo que segura o garfo g (-1 = livre)
 *   esperando_por[id] -> garfo que o filósofo id quer (-1 = nenhum)
 * Por que trylock em loop? Com mutex_lock a thread bloqueada "some" para quem
 * observa; com trylock ela registra o que espera e o grafo fica visível.
 * "Timeout é suspeita, ciclo no grafo é prova."
 */
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include "trace.h"
#include "barrier_compat.h"

#define NUM_FILOSOFOS         5
#define REFEICOES             3
#define INTERVALO_DETECTOR_US 200000  /* checa o grafo a cada 200ms */
#define LIMITE_VERIFICACOES   40      /* desiste depois de ~8s sem ciclo nem término */

pthread_mutex_t garfo[NUM_FILOSOFOS];
pthread_barrier_t barreira_partida;

/* Estado do grafo, protegido por grafo_lock (o detector só LÊ, nunca disputa garfos). */
pthread_mutex_t grafo_lock = PTHREAD_MUTEX_INITIALIZER;
int dono[NUM_FILOSOFOS];
int esperando_por[NUM_FILOSOFOS];
volatile int refeicoes_concluidas[NUM_FILOSOFOS];

void pegar_garfo(int id, int g) {
    TRACE("ESPERA F%d %d", id, g);
    pthread_mutex_lock(&grafo_lock);
    esperando_por[id] = g;
    pthread_mutex_unlock(&grafo_lock);

    while (pthread_mutex_trylock(&garfo[g]) != 0) usleep(1000);  /* evita 100% de CPU */

    pthread_mutex_lock(&grafo_lock);
    esperando_por[id] = -1;
    dono[g] = id;
    pthread_mutex_unlock(&grafo_lock);
    TRACE("PEGA F%d %d", id, g);
}

void soltar_garfo(int id, int g) {
    pthread_mutex_lock(&grafo_lock);
    dono[g] = -1;
    pthread_mutex_unlock(&grafo_lock);
    pthread_mutex_unlock(&garfo[g]);
    TRACE("SOLTA F%d %d", id, g);
}

void *filosofo(void *arg) {
    int id = (int)(long)arg;
    int esquerdo = id, direito = (id + 1) % NUM_FILOSOFOS;

    for (int r = 0; r < REFEICOES; r++) {
        TRACE("PENSA F%d", id);
        usleep(1000 + rand() % 3000);
        TRACE("FOME F%d", id);
        if (r == 0) pthread_barrier_wait(&barreira_partida);  /* força o ciclo, como em versao_deadlock.c */

        pegar_garfo(id, esquerdo);
        if (r == 0) usleep(200000);
        pegar_garfo(id, direito);

        TRACE("COME F%d", id);
        printf("Filosofo %d esta COMENDO (refeicao %d/%d)\n", id, r + 1, REFEICOES);
        usleep(2000 + rand() % 3000);

        soltar_garfo(id, direito);
        soltar_garfo(id, esquerdo);
        refeicoes_concluidas[id]++;
    }
    TRACE("FIM F%d", id);
    return NULL;
}

/* Busca de ciclo (DFS). Cada filósofo espera no máximo UM garfo, então cada nó
 * tem no máximo uma aresta de saída: a DFS vira "seguir a cadeia de espera".
 * Partindo de cada nó, se a cadeia volta a ele, achamos o ciclo.
 * Retorna o tamanho do ciclo (0 = sem ciclo) e o preenche em `ciclo`. */
int detectar_ciclo(int ciclo[NUM_FILOSOFOS]) {
    for (int inicio = 0; inicio < NUM_FILOSOFOS; inicio++) {
        int v = inicio;
        for (int n = 0; n < NUM_FILOSOFOS; n++) {
            int g = esperando_por[v];
            if (g == -1 || dono[g] == -1) break;   /* cadeia termina: sem ciclo por aqui */
            ciclo[n] = v;
            v = dono[g];                           /* aresta v -> dono do garfo que v quer */
            if (v == inicio) return n + 1;
        }
    }
    return 0;
}

int todos_terminaram(void) {
    for (int i = 0; i < NUM_FILOSOFOS; i++)
        if (refeicoes_concluidas[i] < REFEICOES) return 0;
    return 1;
}

void *detector(void *arg) {
    (void)arg;
    int ciclo[NUM_FILOSOFOS];

    for (int i = 0; i < LIMITE_VERIFICACOES; i++) {
        usleep(INTERVALO_DETECTOR_US);
        if (todos_terminaram()) {
            printf("\nTodos os filosofos terminaram de comer sem deadlock.\n");
            printf("(Se isso aconteceu, tente rodar de novo — com timing\n");
            printf("ligeiramente diferente o deadlock deve aparecer.)\n");
            exit(0);
        }

        pthread_mutex_lock(&grafo_lock);
        int tam = detectar_ciclo(ciclo);
        pthread_mutex_unlock(&grafo_lock);
        if (!tam) continue;

        printf("\n=====================================================\n");
        printf("DEADLOCK DETECTADO por ciclo no grafo de espera!\n");
        printf("(nenhum timeout foi usado — isso e uma PROVA formal,\n");
        printf(" nao uma suposicao por falta de progresso)\n");
        printf("=====================================================\n");
        printf("Cadeia de espera circular encontrada:\n");
        for (int k = 0; k < tam; k++)
            printf("  Filosofo %d espera pelo garfo que Filosofo %d segura\n",
                   ciclo[k], ciclo[(k + 1) % tam]);
        printf("\nEssa cadeia fecha um ciclo -> espera circular provada,\n");
        printf("uma das 4 condicoes necessarias para deadlock.\n");
        exit(1);
    }
    printf("\nDetector encerrado sem achar ciclo nem todos terminarem —\n");
    printf("tente aumentar LIMITE_VERIFICACOES se isso acontecer sempre.\n");
    exit(2);
}

int main(void) {
    pthread_t filosofos[NUM_FILOSOFOS], detector_thread;
    srand(1);
    printf("=== JANTAR DOS FILOSOFOS — DETECCAO POR GRAFO DE ESPERA ===\n");
    printf("%d filosofos, cada um tentando comer %d vezes\n\n", NUM_FILOSOFOS, REFEICOES);

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        pthread_mutex_init(&garfo[i], NULL);
        dono[i] = esperando_por[i] = -1;
    }
    pthread_barrier_init(&barreira_partida, NULL, NUM_FILOSOFOS);
    pthread_create(&detector_thread, NULL, detector, NULL);
    for (long i = 0; i < NUM_FILOSOFOS; i++) pthread_create(&filosofos[i], NULL, filosofo, (void *)i);

    pthread_join(detector_thread, NULL);   /* sem join nos filósofos: o detector encerra o processo */
    return 0;
}
