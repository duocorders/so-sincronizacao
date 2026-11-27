/*
 * barrier_compat.h — pthread_barrier_t para macOS (que não o implementa).
 * Mutex + variável de condição com "geração", para a barreira ser reutilizável.
 * Em Linux usa o <pthread.h> nativo.
 */
#ifndef BARRIER_COMPAT_H
#define BARRIER_COMPAT_H

#include <pthread.h>

#ifdef __APPLE__
typedef struct {
    pthread_mutex_t mutex;
    pthread_cond_t  cond;
    unsigned total, esperando, geracao;
} pthread_barrier_t;

static inline int pthread_barrier_init(pthread_barrier_t *b, void *attr, unsigned total) {
    (void)attr;
    pthread_mutex_init(&b->mutex, NULL);
    pthread_cond_init(&b->cond, NULL);
    b->total = total;
    b->esperando = b->geracao = 0;
    return 0;
}

static inline int pthread_barrier_wait(pthread_barrier_t *b) {
    pthread_mutex_lock(&b->mutex);
    unsigned geracao = b->geracao;
    if (++b->esperando == b->total) {   /* último a chegar libera todos */
        b->esperando = 0;
        b->geracao++;
        pthread_cond_broadcast(&b->cond);
    } else {
        while (geracao == b->geracao) pthread_cond_wait(&b->cond, &b->mutex);
    }
    pthread_mutex_unlock(&b->mutex);
    return 0;
}
#endif

#endif /* BARRIER_COMPAT_H */
