/*
 * JANTAR DOS FILÓSOFOS — DETECÇÃO DE DEADLOCK POR GRAFO DE ESPERA
 * -------------------------------------------------------------
 * Mesma armadilha de versao_deadlock.c (todos pegam o garfo ESQUERDO
 * antes do DIREITO), mas a detecção de deadlock aqui NÃO é por
 * timeout. Construímos de verdade um grafo de espera (wait-for graph)
 * e rodamos uma busca de ciclo (DFS) sobre ele — a técnica que um
 * SO real usaria para detectar deadlock em vez de só "achar" que
 * travou depois de esperar um tempo arbitrário.
 *
 * Ideia do grafo:
 *   - dono[g]           -> id do filósofo que segura o garfo g (-1 se livre)
 *   - esperando_por[id] -> garfo que o filósofo id está tentando pegar
 *                          agora (-1 se não está esperando por nada)
 *
 * Cada filósofo esperando por um garfo gera uma aresta dirigida
 * "id -> dono[esperando_por[id]]" no grafo (filósofo espera pelo dono
 * do garfo que quer). Existe deadlock se e somente se esse grafo tem
 * um ciclo — exatamente a definição formal de espera circular.
 *
 * Diferença estrutural importante em relação a versao_deadlock.c:
 * lá, uma thread bloqueada em pthread_mutex_lock() "desaparece" do
 * ponto de vista de quem observa (o SO a coloca pra dormir, sem jeito
 * de outra thread inspecionar "o que ela está esperando"). Aqui cada
 * filósofo faz pthread_mutex_trylock() em loop, atualizando
 * esperando_por a cada tentativa, para que o grafo fique sempre
 * visível e atualizado para a thread detectora.
 *
 * ===================== ROTEIRO DE FALA (apresentação) =====================
 * 1. É o mesmo deadlock, mas agora detectado com rigor e não por suspeita.
 * 2. O grafo de espera: nós = filósofos; aresta "A -> B" = "A espera um
 *    garfo que B segura". Ciclo no grafo = deadlock (é exatamente a
 *    condição de espera circular).
 * 3. Como funciona: dono[g] diz quem segura o garfo g; esperando_por[i]
 *    diz o que o filósofo i quer. O detector roda uma DFS procurando ciclo.
 * 4. Por que trylock em loop? Com pthread_mutex_lock a thread bloqueada
 *    "some" do ponto de vista de quem observa. Com trylock ela registra
 *    o que espera, mantendo o grafo visível.
 * 5. É a técnica que um SO real usaria. Ponto extra: o custo é o busy-wait
 *    leve (usleep(1000)) em troca da observabilidade.
 * Frase-chave: "Timeout é suspeita, ciclo no grafo é prova."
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
#define REFEICOES     3
#define INTERVALO_DETECTOR_US 200000  /* checa o grafo a cada 200ms */
#define LIMITE_VERIFICACOES   40      /* desiste depois de ~8s sem ciclo nem termino */

pthread_mutex_t garfo[NUM_FILOSOFOS];
pthread_barrier_t barreira_partida;

/* Estado do grafo de espera, protegido por grafo_lock (separado dos
 * mutexes dos garfos: o detector só precisa LER esse estado, nunca
 * disputa os garfos de verdade). */
pthread_mutex_t grafo_lock = PTHREAD_MUTEX_INITIALIZER;
volatile int dono[NUM_FILOSOFOS];          /* -1 = garfo livre */
volatile int esperando_por[NUM_FILOSOFOS]; /* -1 = filosofo nao esta esperando */

volatile int refeicoes_concluidas[NUM_FILOSOFOS];

static void tentar_pegar_garfo(int id, int garfo_id) {
    TRACE("ESPERA F%d %d", id, garfo_id);
    for (;;) {
        pthread_mutex_lock(&grafo_lock);
        esperando_por[id] = garfo_id;
        pthread_mutex_unlock(&grafo_lock);

        if (pthread_mutex_trylock(&garfo[garfo_id]) == 0) {
            pthread_mutex_lock(&grafo_lock);
            esperando_por[id] = -1;
            dono[garfo_id] = id;
            pthread_mutex_unlock(&grafo_lock);
            TRACE("PEGA F%d %d", id, garfo_id);
            return;
        }

        usleep(1000); /* evita busy-wait consumindo 100% de CPU */
    }
}

static void soltar_garfo(int id, int garfo_id) {
    (void)id;
    pthread_mutex_lock(&grafo_lock);
    dono[garfo_id] = -1;
    pthread_mutex_unlock(&grafo_lock);
    pthread_mutex_unlock(&garfo[garfo_id]);
    TRACE("SOLTA F%d %d", id, garfo_id);
}

void *filosofo(void *arg) {
    int id = *(int *)arg;
    int esquerdo = id;
    int direito  = (id + 1) % NUM_FILOSOFOS;

    for (int r = 0; r < REFEICOES; r++) {
        TRACE("PENSA F%d", id);
        usleep(1000 + rand() % 3000);
        TRACE("FOME F%d", id);

        if (r == 0) {
            /* sincroniza a primeira tentativa para forcar o ciclo,
               igual a versao_deadlock.c */
            pthread_barrier_wait(&barreira_partida);
        }

        tentar_pegar_garfo(id, esquerdo);

        if (r == 0) {
            usleep(200000); /* da tempo de todos pegarem o garfo esquerdo */
        }

        tentar_pegar_garfo(id, direito);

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

/* DFS clássica de detecção de ciclo: "na_pilha" marca os nós no
 * caminho atual. Se chego num nó que já está na pilha, fechei um ciclo.
 * Cada filósofo espera no máximo UM garfo, então cada nó tem no máximo
 * uma aresta de saída e o grafo é simples.
 *
 * Retorna 1 se encontrou ciclo alcancavel a partir de `atual`, e
 * preenche `ciclo`/`tam_ciclo` com a cadeia de espera encontrada. */
static int dfs_ciclo(int atual, int *visitado, int *na_pilha, int *pai,
                      int *ciclo, int *tam_ciclo) {
    visitado[atual] = 1;
    na_pilha[atual] = 1;

    int proximo_garfo = esperando_por[atual];
    if (proximo_garfo != -1) {
        int proximo = dono[proximo_garfo];
        if (proximo != -1) {
            if (na_pilha[proximo]) {
                /* ciclo fechado: reconstroi a cadeia atual -> ... -> proximo */
                int n = 0;
                int v = atual;
                ciclo[n++] = v;
                while (v != proximo) {
                    v = pai[v];
                    ciclo[n++] = v;
                }
                *tam_ciclo = n;
                return 1;
            }
            if (!visitado[proximo]) {
                pai[proximo] = atual;
                if (dfs_ciclo(proximo, visitado, na_pilha, pai, ciclo, tam_ciclo)) {
                    return 1;
                }
            }
        }
    }

    na_pilha[atual] = 0;
    return 0;
}

/* Constroi o grafo de espera a partir do estado atual e procura um
 * ciclo. Retorna 1 e preenche ciclo/tam_ciclo se achar deadlock. */
static int detectar_ciclo(int *ciclo, int *tam_ciclo) {
    int visitado[NUM_FILOSOFOS] = {0};
    int na_pilha[NUM_FILOSOFOS] = {0};
    int pai[NUM_FILOSOFOS];
    for (int i = 0; i < NUM_FILOSOFOS; i++) pai[i] = -1;

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        if (!visitado[i]) {
            if (dfs_ciclo(i, visitado, na_pilha, pai, ciclo, tam_ciclo)) {
                return 1;
            }
        }
    }
    return 0;
}

void *detector(void *arg) {
    (void)arg;
    int ciclo[NUM_FILOSOFOS];
    int tam_ciclo = 0;

    for (int verificacao = 0; verificacao < LIMITE_VERIFICACOES; verificacao++) {
        usleep(INTERVALO_DETECTOR_US);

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

        pthread_mutex_lock(&grafo_lock);
        int achou = detectar_ciclo(ciclo, &tam_ciclo);
        /* copia local antes de soltar o lock, para imprimir com calma */
        int ciclo_local[NUM_FILOSOFOS];
        int tam_local = tam_ciclo;
        for (int i = 0; i < tam_local; i++) ciclo_local[i] = ciclo[i];
        pthread_mutex_unlock(&grafo_lock);

        if (achou) {
            printf("\n=====================================================\n");
            printf("DEADLOCK DETECTADO por ciclo no grafo de espera!\n");
            printf("(nenhum timeout foi usado — isso e uma PROVA formal,\n");
            printf(" nao uma suposicao por falta de progresso)\n");
            printf("=====================================================\n");
            printf("Cadeia de espera circular encontrada:\n");
            /* ciclo_local foi montado seguindo pai[], ou seja, de tras para
             * frente: ciclo_local[i] espera por ciclo_local[i-1]. Percorremos
             * ao contrario para imprimir na ordem natural "quem -> prox". */
            for (int i = tam_local - 1; i >= 0; i--) {
                int quem = ciclo_local[i];
                int prox = ciclo_local[(i - 1 + tam_local) % tam_local];
                printf("  Filosofo %d espera pelo garfo que Filosofo %d segura\n",
                       quem, prox);
            }
            printf("\nEssa cadeia fecha um ciclo -> espera circular provada,\n");
            printf("uma das 4 condicoes necessarias para deadlock.\n");
            exit(1);
        }
    }

    printf("\nDetector encerrado sem achar ciclo nem todos terminarem —\n");
    printf("tente aumentar LIMITE_VERIFICACOES se isso acontecer sempre.\n");
    exit(2);
}

int main(void) {
    pthread_t filosofos[NUM_FILOSOFOS];
    pthread_t detector_thread;
    int ids[NUM_FILOSOFOS];

    srand(1);

    printf("=== JANTAR DOS FILOSOFOS — DETECCAO POR GRAFO DE ESPERA ===\n");
    printf("%d filosofos, cada um tentando comer %d vezes\n\n",
           NUM_FILOSOFOS, REFEICOES);

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        pthread_mutex_init(&garfo[i], NULL);
        dono[i] = -1;
        esperando_por[i] = -1;
        refeicoes_concluidas[i] = 0;
    }
    pthread_barrier_init(&barreira_partida, NULL, NUM_FILOSOFOS);

    pthread_create(&detector_thread, NULL, detector, NULL);

    for (int i = 0; i < NUM_FILOSOFOS; i++) {
        ids[i] = i;
        pthread_create(&filosofos[i], NULL, filosofo, &ids[i]);
    }

    /* Não damos join nos filósofos de propósito: se travarem, o
       detector cuida de encerrar o processo. */
    pthread_join(detector_thread, NULL);

    return 0;
}
