/*
 * LEITORES-ESCRITORES — PRIORIDADE AO LEITOR (1º problema clássico, Silberschatz)
 *
 * Vários leitores leem juntos; escritor precisa de acesso EXCLUSIVO.
 *   mutex -> protege read_count
 *   wrt   -> o PRIMEIRO leitor bloqueia os escritores, o ÚLTIMO os libera
 * Custo: se sempre chega leitor novo, read_count nunca zera e o escritor
 * espera indefinidamente (STARVATION). Compare com prioridade_escritor.c.
 */
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <time.h>
#include "trace.h"
#include "sem_compat.h"

#define NUM_READERS 6
#define NUM_WRITERS 3
#define ROUNDS      3   /* quantas vezes cada thread acessa o dado */

sem_t mutex, wrt;
int read_count = 0;
int dado_compartilhado = 0;

struct timespec inicio_programa;
double tempo_espera_escritores_total = 0.0;
pthread_mutex_t stats_lock = PTHREAD_MUTEX_INITIALIZER;

double agora_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (ts.tv_sec - inicio_programa.tv_sec) * 1000.0 + (ts.tv_nsec - inicio_programa.tv_nsec) / 1e6;
}

void *reader(void *arg) {
    int id = (int)(long)arg;
    for (int r = 0; r < ROUNDS; r++) {
        TRACE("QUER L%d", id);
        sem_wait(&mutex);
        int leitores_ativos = ++read_count;   /* cópia local: ler fora do mutex seria data race */
        if (read_count == 1) sem_wait(&wrt);  /* só o PRIMEIRO leitor bloqueia escritores */
        sem_post(&mutex);

        TRACE("LE L%d", id);
        printf("[%7.1fms] Leitor %d  LENDO   (valor = %d) | leitores ativos: %d\n",
               agora_ms(), id, dado_compartilhado, leitores_ativos);
        usleep(5000 + rand() % 5000);         /* simula a leitura */
        TRACE("SAI L%d", id);

        sem_wait(&mutex);
        if (--read_count == 0) sem_post(&wrt); /* só o ÚLTIMO libera: se nunca zerar, escritor trava */
        sem_post(&mutex);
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
        sem_wait(&wrt);                       /* exclusão total; pode esperar muito */
        TRACE("ESCREVE E%d", id);
        double esperou = agora_ms() - t_pedido;

        pthread_mutex_lock(&stats_lock);
        tempo_espera_escritores_total += esperou;
        pthread_mutex_unlock(&stats_lock);

        dado_compartilhado++;
        printf("[%7.1fms] Escritor %d ESCREVENDO (esperou %.1fms, novo valor = %d)\n",
               agora_ms(), id, esperou, dado_compartilhado);
        usleep(8000 + rand() % 6000);         /* simula a escrita */

        TRACE("SAI E%d", id);
        sem_post(&wrt);
        usleep(rand() % 8000);
    }
    TRACE("FIM E%d", id);
    return NULL;
}

int main(void) {
    pthread_t readers[NUM_READERS], writers[NUM_WRITERS];

    clock_gettime(CLOCK_MONOTONIC, &inicio_programa);
    srand(42);
    sem_init(&mutex, 0, 1);
    sem_init(&wrt, 0, 1);

    printf("=== LEITORES-ESCRITORES: PRIORIDADE AO LEITOR ===\n");
    printf("%d leitores, %d escritores, %d rodadas cada\n\n", NUM_READERS, NUM_WRITERS, ROUNDS);

    for (long i = 0; i < NUM_READERS; i++) pthread_create(&readers[i], NULL, reader, (void *)(i + 1));
    for (long i = 0; i < NUM_WRITERS; i++) pthread_create(&writers[i], NULL, writer, (void *)(i + 1));
    for (int i = 0; i < NUM_READERS; i++) pthread_join(readers[i], NULL);
    for (int i = 0; i < NUM_WRITERS; i++) pthread_join(writers[i], NULL);

    printf("\n---------------------------------------------------------\n");
    printf("Valor final do dado: %d (esperado: %d escritas)\n", dado_compartilhado, NUM_WRITERS * ROUNDS);
    printf("Tempo medio de espera por escritor: %.2f ms\n", tempo_espera_escritores_total / (NUM_WRITERS * ROUNDS));
    printf("(Compare esse numero com a versao prioridade_escritor.c)\n");
    return 0;
}
