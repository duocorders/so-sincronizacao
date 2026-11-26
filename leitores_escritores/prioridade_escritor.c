/*
 * LEITORES-ESCRITORES — PRIORIDADE AO ESCRITOR (2º problema clássico)
 * ---------------------------------------------------------------------
 * Regra adicional em relação à versão "prioridade ao leitor": assim
 * que um escritor manifesta intenção de escrever, NENHUM novo leitor
 * consegue começar a ler — eles esperam até o(s) escritor(es) atual(is)
 * e pendente(s) terminarem. Isso evita starvation do escritor, mas
 * pode fazer leitores esperarem mais.
 *
 * Estrutura clássica:
 *   sem_t mutex1     -> protege read_count
 *   sem_t mutex2     -> protege write_count
 *   sem_t wrt        -> exclusão para acessar o dado (escritores e o
 *                        "grupo" de leitores disputam isso)
 *   sem_t read_try   -> portão: se algum escritor está esperando/
 *                        escrevendo, novos leitores ficam bloqueados
 *                        aqui antes mesmo de tentar ler
 *   int   read_count, write_count
 *
 * Compare o "tempo médio de espera do escritor" e o "tempo médio de
 * espera do leitor" impressos no final com os da versão
 * prioridade_leitor.c — é exatamente esse contraste que vale a pena
 * mostrar na apresentação.
 *
 * ===================== ROTEIRO DE FALA (apresentação) =====================
 * 1. Mesmo problema da versão anterior, com a regra invertida: assim que um
 *    escritor quer escrever, NENHUM leitor novo entra. Leitores que já estão
 *    lendo terminam, o escritor entra, e só então os leitores voltam.
 * 2. O mecanismo novo é o PORTÃO "read_try": o escritor o fecha e o leitor
 *    precisa passar por ele antes de entrar. write_count (protegido por
 *    mutex2) diz quando o primeiro escritor fecha e o último abre.
 * 3. Resultado: o escritor para de sofrer starvation, mas agora os LEITORES
 *    podem esperar mais. Mostre os dois tempos médios no final e compare com
 *    prioridade_leitor.c.
 * Frase-chave: "Troquei quem sofre starvation. Não eliminei o problema,
 * escolhi quem paga o preço."
 * Pergunta provável: existe solução sem starvation? Sim, uma versão "justa"
 * (fair), com fila FIFO, mas ela reduz o paralelismo.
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
#define ROUNDS       3

sem_t mutex1;      /* protege read_count */
sem_t mutex2;      /* protege write_count */
sem_t wrt;         /* exclusão para acessar o dado */
sem_t read_try;    /* portão que barra novos leitores quando há escritor */

int read_count = 0;
int write_count = 0;
int dado_compartilhado = 0;

struct timespec inicio_programa;
double agora_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (ts.tv_sec - inicio_programa.tv_sec) * 1000.0 +
           (ts.tv_nsec - inicio_programa.tv_nsec) / 1e6;
}

double tempo_espera_escritores_total = 0.0;
double tempo_espera_leitores_total = 0.0;
pthread_mutex_t stats_lock = PTHREAD_MUTEX_INITIALIZER;

typedef struct { int id; } arg_t;

void *reader(void *arg) {
    int id = ((arg_t *)arg)->id;

    for (int r = 0; r < ROUNDS; r++) {
        double t_pedido = agora_ms();

        /*  O portão: se há escritor querendo entrar, o leitor
         * fica parado aqui, ANTES de tentar ler. É isso que dá a
         * prioridade ao escritor. */
        TRACE("QUER L%d", id);
        sem_wait(&read_try);   /* bloqueado aqui se houver escritor ativo/esperando */
        sem_wait(&mutex1);
        read_count++;
        if (read_count == 1) {
            sem_wait(&wrt);     /* primeiro leitor bloqueia escritores */
        }
        sem_post(&mutex1);
        sem_post(&read_try);

        double t_entrou = agora_ms();
        pthread_mutex_lock(&stats_lock);
        TRACE("LE L%d", id);
        tempo_espera_leitores_total += (t_entrou - t_pedido);
        pthread_mutex_unlock(&stats_lock);

        printf("[%7.1fms] Leitor %d  LENDO   (valor = %d, esperou %.1fms)\n",
               agora_ms(), id, dado_compartilhado, t_entrou - t_pedido);
        usleep(5000 + (rand() % 5000));

        TRACE("SAI L%d", id);
        sem_wait(&mutex1);
        read_count--;
        if (read_count == 0) {
            sem_post(&wrt);
        }
        sem_post(&mutex1);

        usleep(rand() % 8000);
    }
    TRACE("FIM L%d", id);
    return NULL;
}

void *writer(void *arg) {
    int id = ((arg_t *)arg)->id;

    for (int r = 0; r < ROUNDS; r++) {
        double t_pedido = agora_ms();

        TRACE("QUER E%d", id);
        sem_wait(&mutex2);
        write_count++;
        if (write_count == 1) {
            /*  O primeiro escritor fecha o portão para todos os
             * leitores novos. Escritores seguintes não precisam fechar de
             * novo. */
            sem_wait(&read_try); /* barra novos leitores a partir de agora */
        }
        sem_post(&mutex2);

        sem_wait(&wrt); /* exclusão total sobre o dado */
        TRACE("ESCREVE E%d", id);
        double t_entrou = agora_ms();
        pthread_mutex_lock(&stats_lock);
        tempo_espera_escritores_total += (t_entrou - t_pedido);
        pthread_mutex_unlock(&stats_lock);

        dado_compartilhado += 1;
        printf("[%7.1fms] Escritor %d ESCREVENDO (esperou %.1fms, novo valor = %d)\n",
               agora_ms(), id, t_entrou - t_pedido, dado_compartilhado);
        usleep(8000 + (rand() % 6000));

        TRACE("SAI E%d", id);
        sem_post(&wrt);

        sem_wait(&mutex2);
        write_count--;
        if (write_count == 0) {
            /*  O último escritor reabre o portão. */
            sem_post(&read_try); /* libera leitores de novo */
        }
        sem_post(&mutex2);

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

    sem_init(&mutex1, 0, 1);
    sem_init(&mutex2, 0, 1);
    sem_init(&wrt, 0, 1);
    sem_init(&read_try, 0, 1);

    printf("=== LEITORES-ESCRITORES: PRIORIDADE AO ESCRITOR ===\n");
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
    printf("Tempo medio de espera por leitor:   %.2f ms\n",
           tempo_espera_leitores_total / (NUM_READERS * ROUNDS));
    printf("(Compare com a versao prioridade_leitor.c)\n");

    sem_destroy(&mutex1);
    sem_destroy(&mutex2);
    sem_destroy(&wrt);
    sem_destroy(&read_try);
    return 0;
}
