/*
 * LEITORES-ESCRITORES — PRIORIDADE AO ESCRITOR (2º problema clássico)
 *
 * Assim que um escritor quer escrever, NENHUM leitor novo entra.
 *   mutex1   -> protege read_count
 *   mutex2   -> protege write_count
 *   wrt      -> exclusão sobre o dado (escritores vs. "grupo" de leitores)
 *   read_try -> PORTÃO: o primeiro escritor fecha, o último reabre
 * "Troquei quem sofre starvation: agora quem pode esperar são os leitores."
 * Compare os tempos médios com prioridade_leitor.c.
 */
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <time.h>
#include "trace.h"
#include "sem_compat.h"

#define NUM_READERS 6
#define NUM_WRITERS 3
#define ROUNDS      3

sem_t mutex1, mutex2, wrt, read_try;
int read_count = 0, write_count = 0;
int dado_compartilhado = 0;

struct timespec inicio_programa;
double tempo_espera_escritores_total = 0.0, tempo_espera_leitores_total = 0.0;
pthread_mutex_t stats_lock = PTHREAD_MUTEX_INITIALIZER;

double agora_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (ts.tv_sec - inicio_programa.tv_sec) * 1000.0 + (ts.tv_nsec - inicio_programa.tv_nsec) / 1e6;
}

void *reader(void *arg) {
    int id = (int)(long)arg;
    for (int r = 0; r < ROUNDS; r++) {
        double t_pedido = agora_ms();
        TRACE("QUER L%d", id);
        sem_wait(&read_try);                  /* barrado aqui se há escritor ativo/esperando */
        sem_wait(&mutex1);
        if (++read_count == 1) sem_wait(&wrt);/* primeiro leitor bloqueia escritores */
        sem_post(&mutex1);
        sem_post(&read_try);

        double esperou = agora_ms() - t_pedido;
        pthread_mutex_lock(&stats_lock);
        TRACE("LE L%d", id);
        tempo_espera_leitores_total += esperou;
        pthread_mutex_unlock(&stats_lock);

        printf("[%7.1fms] Leitor %d  LENDO   (valor = %d, esperou %.1fms)\n",
               agora_ms(), id, dado_compartilhado, esperou);
        usleep(5000 + rand() % 5000);

        TRACE("SAI L%d", id);
        sem_wait(&mutex1);
        if (--read_count == 0) sem_post(&wrt);
        sem_post(&mutex1);
        usleep(rand() % 8000);
    }
    TRACE("FIM L%d", id);
    return NULL;
}

void *writer(void *arg) {
    int id = (int)(long)arg;
    for (int r = 0; r < ROUNDS; r++) {
        double t_pedido = agora_ms();
        TRACE("QUER E%d", id);
        sem_wait(&mutex2);
        if (++write_count == 1) sem_wait(&read_try); /* primeiro escritor FECHA o portão */
        sem_post(&mutex2);

        sem_wait(&wrt);                       /* exclusão total sobre o dado */
        TRACE("ESCREVE E%d", id);
        double esperou = agora_ms() - t_pedido;
        pthread_mutex_lock(&stats_lock);
        tempo_espera_escritores_total += esperou;
        pthread_mutex_unlock(&stats_lock);

        dado_compartilhado++;
        printf("[%7.1fms] Escritor %d ESCREVENDO (esperou %.1fms, novo valor = %d)\n",
               agora_ms(), id, esperou, dado_compartilhado);
        usleep(8000 + rand() % 6000);

        TRACE("SAI E%d", id);
        sem_post(&wrt);

        sem_wait(&mutex2);
        if (--write_count == 0) sem_post(&read_try); /* último escritor REABRE o portão */
        sem_post(&mutex2);
        usleep(rand() % 8000);
    }
    TRACE("FIM E%d", id);
    return NULL;
}

int main(void) {
    pthread_t readers[NUM_READERS], writers[NUM_WRITERS];

    clock_gettime(CLOCK_MONOTONIC, &inicio_programa);
    srand(42);
    sem_init(&mutex1, 0, 1);
    sem_init(&mutex2, 0, 1);
    sem_init(&wrt, 0, 1);
    sem_init(&read_try, 0, 1);

    printf("=== LEITORES-ESCRITORES: PRIORIDADE AO ESCRITOR ===\n");
    printf("%d leitores, %d escritores, %d rodadas cada\n\n", NUM_READERS, NUM_WRITERS, ROUNDS);

    for (long i = 0; i < NUM_READERS; i++) pthread_create(&readers[i], NULL, reader, (void *)(i + 1));
    for (long i = 0; i < NUM_WRITERS; i++) pthread_create(&writers[i], NULL, writer, (void *)(i + 1));
    for (int i = 0; i < NUM_READERS; i++) pthread_join(readers[i], NULL);
    for (int i = 0; i < NUM_WRITERS; i++) pthread_join(writers[i], NULL);

    printf("\n---------------------------------------------------------\n");
    printf("Valor final do dado: %d (esperado: %d escritas)\n", dado_compartilhado, NUM_WRITERS * ROUNDS);
    printf("Tempo medio de espera por escritor: %.2f ms\n", tempo_espera_escritores_total / (NUM_WRITERS * ROUNDS));
    printf("Tempo medio de espera por leitor:   %.2f ms\n", tempo_espera_leitores_total / (NUM_READERS * ROUNDS));
    printf("(Compare com a versao prioridade_leitor.c)\n");
    return 0;
}
