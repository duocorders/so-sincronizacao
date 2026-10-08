/*
 * sem_compat.h — semáforos POSIX sem nome, portáveis para macOS
 * -------------------------------------------------------------
 * No macOS, sem_init() existe mas falha sempre (retorna -1, errno =
 * ENOSYS): semáforos sem nome não são suportados. Como os programas não
 * checavam o retorno, sem_wait()/sem_post() viravam "no-ops" e a exclusão
 * mútua simplesmente não existia.
 *
 * Aqui, em macOS, implementamos sem_t com mutex + variável de condição
 * (a mesma interface: sem_init/sem_wait/sem_post/sem_destroy). Em Linux
 * usamos o <semaphore.h> nativo, sem mudar nada.
 */
#ifndef SEM_COMPAT_H
#define SEM_COMPAT_H

#ifdef __APPLE__

#include <pthread.h>

typedef struct {
    pthread_mutex_t mutex;
    pthread_cond_t  cond;
    unsigned int    valor;
} sem_t;

static inline int sem_init(sem_t *s, int pshared, unsigned int valor) {
    (void)pshared;
    pthread_mutex_init(&s->mutex, NULL);
    pthread_cond_init(&s->cond, NULL);
    s->valor = valor;
    return 0;
}

static inline int sem_wait(sem_t *s) {
    pthread_mutex_lock(&s->mutex);
    while (s->valor == 0) {
        pthread_cond_wait(&s->cond, &s->mutex);
    }
    s->valor--;
    pthread_mutex_unlock(&s->mutex);
    return 0;
}

static inline int sem_post(sem_t *s) {
    pthread_mutex_lock(&s->mutex);
    s->valor++;
    pthread_cond_signal(&s->cond);
    pthread_mutex_unlock(&s->mutex);
    return 0;
}

static inline int sem_destroy(sem_t *s) {
    pthread_mutex_destroy(&s->mutex);
    pthread_cond_destroy(&s->cond);
    return 0;
}

#else
#include <semaphore.h>
#endif

#endif /* SEM_COMPAT_H */
