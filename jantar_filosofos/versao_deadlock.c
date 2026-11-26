/*
 * JANTAR DOS FILÓSOFOS — VERSÃO COM DEADLOCK (de propósito)
 * -------------------------------------------------------------
 * N filósofos em mesa redonda, N garfos (um entre cada par). Cada
 * filósofo precisa dos DOIS garfos ao seu lado para comer.
 *
 * Erro clássico: TODOS pegam primeiro o garfo da ESQUERDA e depois
 * tentam pegar o da DIREITA. Se todos pegarem o da esquerda ao mesmo
 * tempo, ninguém consegue o da direita — espera circular perfeita.
 *
 * Uma thread monitora o estado de todo mundo. Se depois de alguns
 * segundos nem todos os filósofos terminaram de comer, ela declara
 * DEADLOCK, imprime quem está travado esperando o quê, e encerra o
 * programa (o SO libera os mutexes ao término do processo).
 *
 * É esperado e proposital que este programa TRAVE. Isso é o que
 * queremos mostrar ao vivo na apresentação.
 *
 * Detalhe de implementação: usamos uma pthread_barrier para garantir
 * que TODOS os filósofos peguem o garfo da esquerda praticamente no
 * mesmo instante na primeira rodada. Sem isso, o agendador do SO às
 * vezes intercala as threads de um jeito que o deadlock não chega a
 * se formar (alguém come e libera os garfos antes dos outros
 * chegarem) — o que tornaria a demonstração pouco confiável. Com a
 * barreira, a condição de espera circular é criada de forma
 * praticamente garantida.
 *
 * ===================== ROTEIRO DE FALA (apresentação) =====================
 * 1. O problema: 5 filósofos, 5 garfos, e cada um precisa dos DOIS garfos
 *    vizinhos para comer. É uma metáfora para processos que precisam de
 *    vários recursos ao mesmo tempo.
 * 2. Rode e mostre o programa TRAVANDO. É proposital.
 * 3. As 4 condições de Coffman (todas precisam valer para haver deadlock):
 *      a) Exclusão mútua:  um garfo só serve a um filósofo (mutex).
 *      b) Posse e espera:  segura o esquerdo enquanto espera o direito.
 *      c) Não preempção:   ninguém toma o garfo à força de outro.
 *      d) Espera circular: 0 espera 1, 1 espera 2, ..., 4 espera 0.
 * 4. A barreira e o usleep(200000) não "criam" o bug, só garantem que ele
 *    apareça sempre na demo. O bug real está em todos pegarem esquerda
 *    primeiro. Sem eles o deadlock seria intermitente.
 * 5. Diferença: PREVENIR (garçom / ordenação) vs DETECTAR (monitor / grafo).
 *    Este arquivo detecta por TIMEOUT (suspeita); o grafo detecta por
 *    ciclo (prova).
 * ==========================================================================
 */

#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include <unistd.h>
#include "trace.h"

#ifdef __APPLE__
/* macOS (Darwin/BSD libpthread) não implementa pthread_barrier_t.
 * Substituto mínimo via mutex + condvar, com a mesma interface usada
 * abaixo (init/wait/destroy). */
typedef struct {
    pthread_mutex_t mutex;
    pthread_cond_t cond;
    int count;
    int esperando;
    int geracao;
} pthread_barrier_t;

#define PTHREAD_BARRIER_SERIAL_THREAD 1

static int pthread_barrier_init(pthread_barrier_t *b, void *attr, unsigned count) {
    (void)attr;
    if (count == 0) return -1;
    pthread_mutex_init(&b->mutex, NULL);
    pthread_cond_init(&b->cond, NULL);
    b->count = (int)count;
    b->esperando = 0;
    b->geracao = 0;
    return 0;
}

static int pthread_barrier_wait(pthread_barrier_t *b) {
    pthread_mutex_lock(&b->mutex);
    int geracao_atual = b->geracao;
    b->esperando++;
    if (b->esperando == b->count) {
        b->geracao++;
        b->esperando = 0;
        pthread_cond_broadcast(&b->cond);
        pthread_mutex_unlock(&b->mutex);
        return PTHREAD_BARRIER_SERIAL_THREAD;
    }
    while (geracao_atual == b->geracao) {
        pthread_cond_wait(&b->cond, &b->mutex);
    }
    pthread_mutex_unlock(&b->mutex);
    return 0;
}

__attribute__((unused))
static int pthread_barrier_destroy(pthread_barrier_t *b) {
    pthread_mutex_destroy(&b->mutex);
    pthread_cond_destroy(&b->cond);
    return 0;
}
#endif

#define NUM_FILOSOFOS 5
#define REFEICOES     3     /* quantas vezes cada um tenta comer */
#define TIMEOUT_SEGUNDOS 4  /* tempo que o monitor espera antes de acusar deadlock */

pthread_mutex_t garfo[NUM_FILOSOFOS];
pthread_barrier_t barreira_partida; /* sincroniza a primeira tentativa de todos */

typedef enum { PENSANDO, COM_FOME, ESPERANDO_ESQUERDO, ESPERANDO_DIREITO, COMENDO } estado_t;
volatile estado_t estado[NUM_FILOSOFOS];
volatile int refeicoes_concluidas[NUM_FILOSOFOS];

const char *nome_estado(estado_t e) {
    switch (e) {
        case PENSANDO: return "pensando";
        case COM_FOME: return "com fome";
        case ESPERANDO_ESQUERDO: return "esperando garfo ESQUERDO";
        case ESPERANDO_DIREITO: return "esperando garfo DIREITO";
        case COMENDO: return "comendo";
    }
    return "?";
}

void *filosofo(void *arg) {
    int id = *(int *)arg;
    int esquerdo = id;
    int direito  = (id + 1) % NUM_FILOSOFOS;

    for (int r = 0; r < REFEICOES; r++) {
        estado[id] = PENSANDO;
        TRACE("PENSA F%d", id);
        usleep(1000 + rand() % 3000);

        estado[id] = COM_FOME;
        TRACE("FOME F%d", id);

        if (r == 0) {
            /* espera todo mundo chegar aqui para atacar o garfo
               esquerdo no mesmo instante -> deadlock garantido */
            pthread_barrier_wait(&barreira_partida);
        }

        estado[id] = ESPERANDO_ESQUERDO;
        /*  O erro de projeto: TODOS usam a mesma ordem (esquerda
         * primeiro). Se todos pegam o esquerdo ao mesmo tempo, forma-se
         * um ciclo perfeito. */
        TRACE("ESPERA F%d %d", id, esquerdo);
        pthread_mutex_lock(&garfo[esquerdo]);   /* pega o garfo da esquerda */
        TRACE("PEGA F%d %d", id, esquerdo);

        if (r == 0) {
            /* da tempo de TODOS pegarem o proprio garfo esquerdo antes
               de qualquer um partir para o direito -> fecha o ciclo */
            usleep(200000);
        }

        estado[id] = ESPERANDO_DIREITO;
        /*  Posse e espera: já segura o esquerdo e bloqueia aqui
         * esperando o direito, que está na mão do vizinho. */
        TRACE("ESPERA F%d %d", id, direito);
        pthread_mutex_lock(&garfo[direito]);    /* tenta pegar o da direita -> AQUI trava */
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

void *monitor(void *arg) {
    (void)arg;
    for (int seg = 0; seg < TIMEOUT_SEGUNDOS * 2; seg++) {
        usleep(500000); /* checa a cada 0.5s */

        int todos_terminaram = 1;
        for (int i = 0; i < NUM_FILOSOFOS; i++) {
            if (refeicoes_concluidas[i] < REFEICOES) todos_terminaram = 0;
        }
        if (todos_terminaram) {
            printf("\nTodos os filosofos terminaram de comer sem deadlock.\n");
            printf("(Se isso aconteceu, tente rodar de novo — com timing\n");
            printf("ligeiramente diferente o deadlock deve aparecer.)\n");
            exit(0);
        }
    }

    /*  Detecção por TIMEOUT: se ninguém terminou em 4s, assume
     * deadlock. É uma heurística e pode errar (um programa lento não é
     * um programa travado). A versão do grafo resolve isso. */
    printf("\n=====================================================\n");
    printf("DEADLOCK DETECTADO apos %d segundos sem progresso!\n", TIMEOUT_SEGUNDOS);
    printf("=====================================================\n");
    printf("Estado de cada filosofo no momento do travamento:\n");
    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        printf("  Filosofo %d: %-28s | refeicoes concluidas: %d/%d\n",
               i, nome_estado(estado[i]), refeicoes_concluidas[i], REFEICOES);
    }
    printf("\nRepare no padrao circular: cada filosofo consegue o garfo\n");
    printf("da esquerda e fica preso esperando o da direita, que esta\n");
    printf("nas maos do vizinho -- que por sua vez espera o proximo.\n");
    printf("Isso e espera circular, uma das 4 condicoes de deadlock.\n");

    /* Encerra o processo — as threads travadas nunca vao retornar,
       mas o SO libera todos os recursos quando o processo morre. */
    exit(1);
}

int main(void) {
    pthread_t filosofos[NUM_FILOSOFOS];
    pthread_t monitor_thread;
    int ids[NUM_FILOSOFOS];

    srand(1);

    printf("=== JANTAR DOS FILOSOFOS — VERSAO COM DEADLOCK ===\n");
    printf("%d filosofos, cada um tentando comer %d vezes\n\n",
           NUM_FILOSOFOS, REFEICOES);

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        pthread_mutex_init(&garfo[i], NULL);
        estado[i] = PENSANDO;
        refeicoes_concluidas[i] = 0;
    }
    pthread_barrier_init(&barreira_partida, NULL, NUM_FILOSOFOS);

    pthread_create(&monitor_thread, NULL, monitor, NULL);

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        ids[i] = i;
        pthread_create(&filosofos[i], NULL, filosofo, &ids[i]);
    }

    /* Não damos join nos filósofos de propósito: se travarem, o
       monitor cuida de encerrar o processo. */
    pthread_join(monitor_thread, NULL);

    return 0;
}
