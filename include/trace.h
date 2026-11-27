/*
 * trace.h — eventos de sincronização para o visualizador SyncLab.
 *
 * Desligado por padrão: só imprime quando a variável de ambiente
 * SYNCLAB_TRACE=1 está definida, então `make run-*` continua igual.
 *
 * Cada evento vai para o stderr numa linha "@@ EVENTO args...". O app lê essas
 * linhas e anima a execução real (threads de verdade) passo a passo.
 * SYNCLAB_TRACE_MAX limita a quantidade de eventos (padrão 2000).
 *
 * O lock interno garante que as linhas não se misturem; ele só existe
 * quando o trace está ligado e não protege nenhum dado do programa.
 */
#ifndef SYNCLAB_TRACE_H
#define SYNCLAB_TRACE_H

#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <pthread.h>

/*
 * Com o trace ligado, a saída do printf vai sem buffer: quando o stdout é um
 * pipe (o app lendo o programa), o C bufferiza tudo até o fim e a saída só
 * apareceria quando o programa terminasse. Sem SYNCLAB_TRACE nada muda.
 */
__attribute__((constructor, unused))
static void synclab_trace_init(void) {
    const char *e = getenv("SYNCLAB_TRACE");
    if (e && e[0] && e[0] != '0') setvbuf(stdout, NULL, _IONBF, 0);
}

static pthread_mutex_t synclab_trace_lock = PTHREAD_MUTEX_INITIALIZER;
static int synclab_trace_ligado = -1;
static long synclab_trace_total = 0;
static long synclab_trace_max = 2000;

__attribute__((unused, format(printf, 1, 2)))
static void TRACE(const char *fmt, ...) {
    pthread_mutex_lock(&synclab_trace_lock);
    if (synclab_trace_ligado < 0) {
        const char *e = getenv("SYNCLAB_TRACE");
        const char *m = getenv("SYNCLAB_TRACE_MAX");
        synclab_trace_ligado = (e && e[0] && e[0] != '0');
        if (m) synclab_trace_max = atol(m);
    }
    if (synclab_trace_ligado && synclab_trace_total < synclab_trace_max) {
        synclab_trace_total++;
        va_list ap;
        va_start(ap, fmt);
        fputs("@@ ", stderr);
        vfprintf(stderr, fmt, ap);
        fputc('\n', stderr);
        fflush(stderr);
        va_end(ap);
    }
    pthread_mutex_unlock(&synclab_trace_lock);
}

#endif
