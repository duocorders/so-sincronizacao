/*
 * LEITORES-ESCRITORES — PRIORIDADE AO LEITOR (1º problema clássico)
 * --------------------------------------------------------------------
 * Regra: vários leitores podem ler ao mesmo tempo. Um escritor precisa
 * de acesso exclusivo (nem outro escritor, nem leitor pode estar
 * acessando o dado). Nesta variante, leitores NUNCA esperam se já
 * existe outro leitor lendo — mesmo que um escritor esteja na fila.
 *
 * Consequência: se leitores chegam continuamente, um escritor pode
 * esperar indefinidamente (starvation do escritor). É isso que
 * queremos EXPOR nos números finais (tempo médio de espera do
 * escritor tende a ser maior que na variante de prioridade ao
 * escritor — compare com prioridade_escritor.c).
 *
 * Estrutura clássica (Silberschatz):
 *   sem_t mutex     -> protege a variável read_count
 *   sem_t wrt       -> garante exclusão mútua para escrever/ler quando
 *                       o primeiro leitor entra / último leitor sai
 *   int   read_count
 *
 * ===================== ROTEIRO DE FALA (apresentação) =====================
 * 1. O problema: um dado compartilhado, com leitores (só leem) e
 *    escritores (alteram). Vários leitores juntos podem; escritor precisa
 *    de acesso EXCLUSIVO. Um mutex simples seria correto, mas proibiria
 *    leitores simultâneos e desperdiçaria paralelismo.
 * 2. O truque: o PRIMEIRO leitor bloqueia os escritores (sem_wait(wrt)) e
 *    o ÚLTIMO leitor os libera (sem_post(wrt)). Os leitores do meio
 *    entram sem esperar. read_count é protegido por "mutex".
 * 3. O custo (STARVATION): se sempre chega leitor novo, read_count nunca
 *    volta a 0 e o escritor espera indefinidamente.
 * 4. Mostre no final "Tempo medio de espera por escritor" e compare com
 *    prioridade_escritor.c.
 * Frase-chave: "Não existe solução neutra: priorizar um lado pode deixar o
 * outro esperando indefinidamente. É um problema de justiça (fairness)."
 * ==========================================================================
 */

#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>
#include "trace.h"
#include "sem_compat.h"
#include <unistd.h>
#include <time.h>

#define NUM_READERS  6
#define NUM_WRITERS  3
#define ROUNDS       3   /* quantas vezes cada thread tenta acessar o dado */

sem_t mutex;       /* protege read_count */
sem_t wrt;         /* exclusão para escrita / primeiro-leitor-último-leitor */
int   read_count = 0;

int   dado_compartilhado = 0;

struct timespec inicio_programa;

double agora_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (ts.tv_sec - inicio_programa.tv_sec) * 1000.0 +
           (ts.tv_nsec - inicio_programa.tv_nsec) / 1e6;
}

/* estatística simples: tempo total de espera acumulado pelos escritores */
double tempo_espera_escritores_total = 0.0;
pthread_mutex_t stats_lock = PTHREAD_MUTEX_INITIALIZER;

typedef struct { int id; } arg_t;

void *reader(void *arg) {
    int id = ((arg_t *)arg)->id;

    for (int r = 0; r < ROUNDS; r++) {
        TRACE("QUER L%d", id);
        sem_wait(&mutex);
        read_count++;
        int leitores_ativos = read_count; /* copia local: ler read_count fora do mutex seria data race */
        if (read_count == 1) {
            /*  Só o PRIMEIRO leitor paga o custo de bloquear os
             * escritores. Quem chega depois entra direto: é isso que dá
             * a prioridade ao leitor (e a starvation do escritor). */
            sem_wait(&wrt); /* primeiro leitor bloqueia escritores */
        }
        sem_post(&mutex);

        TRACE("LE L%d", id);
        printf("[%7.1fms] Leitor %d  LENDO   (valor = %d) | leitores ativos: %d\n",
               agora_ms(), id, dado_compartilhado, leitores_ativos);
        usleep(5000 + (rand() % 5000)); /* simula tempo de leitura */
        TRACE("SAI L%d", id);

        sem_wait(&mutex);
        read_count--;
        if (read_count == 0) {
            /*  Só o ÚLTIMO leitor libera. Se sempre houver outro
             * leitor lendo, esta linha nunca executa e o escritor trava. */
            sem_post(&wrt); /* último leitor libera escritores */
        }
        sem_post(&mutex);

        usleep(rand() % 8000);
    }
    TRACE("FIM L%d", id);
    return NULL;
}

void *writer(void *arg) {
    int id = ((arg_t *)arg)->id;

    for (int r = 0; r < ROUNDS; r++) {
        double t_pedido = agora_ms();
        /*  Escritor precisa do semáforo inteiro: exclusão total. */
        TRACE("QUER E%d", id);
        sem_wait(&wrt); /* pode esperar bastante se leitores nunca param */
        TRACE("ESCREVE E%d", id);
        double t_entrou = agora_ms();

        pthread_mutex_lock(&stats_lock);
        tempo_espera_escritores_total += (t_entrou - t_pedido);
        pthread_mutex_unlock(&stats_lock);

        dado_compartilhado += 1;
        printf("[%7.1fms] Escritor %d ESCREVENDO (esperou %.1fms, novo valor = %d)\n",
               agora_ms(), id, t_entrou - t_pedido, dado_compartilhado);
        usleep(8000 + (rand() % 6000)); /* simula tempo de escrita */

        TRACE("SAI E%d", id);
        sem_post(&wrt);
        usleep(rand() % 8000);
    }
    TRACE("FIM E%d", id);
    return NULL;
}

int main(void) {
    pthread_t readers[NUM_READERS], writers[NUM_WRITERS];
    arg_t reader_args[NUM_READERS], writer_args[NUM_WRITERS];

    clock_gettime(CLOCK_MONOTONIC, &inicio_programa);
    srand(42);

    sem_init(&mutex, 0, 1);
    sem_init(&wrt, 0, 1);

    printf("=== LEITORES-ESCRITORES: PRIORIDADE AO LEITOR ===\n");
    printf("%d leitores, %d escritores, %d rodadas cada\n\n",
           NUM_READERS, NUM_WRITERS, ROUNDS);

    for (int i = 0; i < NUM_READERS; i++) {
        reader_args[i].id = i + 1;
        pthread_create(&readers[i], NULL, reader, &reader_args[i]);
    }
    for (int i = 0; i < NUM_WRITERS; i++) {
        writer_args[i].id = i + 1;
        pthread_create(&writers[i], NULL, writer, &writer_args[i]);
    }

    for (int i = 0; i < NUM_READERS; i++) pthread_join(readers[i], NULL);
    for (int i = 0; i < NUM_WRITERS; i++) pthread_join(writers[i], NULL);

    printf("\n---------------------------------------------------------\n");
    printf("Valor final do dado: %d (esperado: %d escritas)\n",
           dado_compartilhado, NUM_WRITERS * ROUNDS);
    printf("Tempo medio de espera por escritor: %.2f ms\n",
           tempo_espera_escritores_total / (NUM_WRITERS * ROUNDS));
    printf("(Compare esse numero com a versao prioridade_escritor.c)\n");

    sem_destroy(&mutex);
    sem_destroy(&wrt);
    return 0;
}
