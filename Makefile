CC = gcc
CFLAGS = -Wall -Wextra -O2 -pthread
BIN = bin

.PHONY: all clean test tsan bench \
        run-pc-quebrada run-pc-corrigida \
        run-le-leitor run-le-escritor \
        run-jf-deadlock run-jf-deadlock-grafo run-jf-ordenacao run-jf-garcom

all: $(BIN) \
     $(BIN)/pc_quebrada $(BIN)/pc_corrigida \
     $(BIN)/le_prioridade_leitor $(BIN)/le_prioridade_escritor \
     $(BIN)/jf_deadlock $(BIN)/jf_deadlock_grafo $(BIN)/jf_ordenacao $(BIN)/jf_garcom

$(BIN):
	mkdir -p $(BIN)

$(BIN)/pc_quebrada: produtor_consumidor/versao_quebrada.c
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/pc_corrigida: produtor_consumidor/versao_corrigida.c
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/le_prioridade_leitor: leitores_escritores/prioridade_leitor.c
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/le_prioridade_escritor: leitores_escritores/prioridade_escritor.c
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/jf_deadlock: jantar_filosofos/versao_deadlock.c
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/jf_deadlock_grafo: jantar_filosofos/versao_deadlock_grafo.c
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/jf_ordenacao: jantar_filosofos/versao_ordenacao_recursos.c
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/jf_garcom: jantar_filosofos/versao_garcom.c
	$(CC) $(CFLAGS) -o $@ $<

# Atalhos para rodar cada demo diretamente com "make run-..."
run-pc-quebrada: $(BIN)/pc_quebrada
	./$(BIN)/pc_quebrada

run-pc-corrigida: $(BIN)/pc_corrigida
	./$(BIN)/pc_corrigida

run-le-leitor: $(BIN)/le_prioridade_leitor
	./$(BIN)/le_prioridade_leitor

run-le-escritor: $(BIN)/le_prioridade_escritor
	./$(BIN)/le_prioridade_escritor

run-jf-deadlock: $(BIN)/jf_deadlock
	./$(BIN)/jf_deadlock

run-jf-deadlock-grafo: $(BIN)/jf_deadlock_grafo
	./$(BIN)/jf_deadlock_grafo

run-jf-ordenacao: $(BIN)/jf_ordenacao
	./$(BIN)/jf_ordenacao

run-jf-garcom: $(BIN)/jf_garcom
	./$(BIN)/jf_garcom

# Roda o harness de testes de corretude sobre as versoes corrigidas.
test: all
	bash tests/run_tests.sh

# Compila as versoes corrigidas com ThreadSanitizer e roda cada uma
# uma vez, provando ausencia de data races (nao prova ausencia de
# deadlock nem de erros de logica, so de race condition).
TSAN_BIN = $(BIN)/tsan
TSAN_CFLAGS = -Wall -Wextra -O0 -g -pthread -fsanitize=thread

tsan:
	mkdir -p $(TSAN_BIN)
	$(CC) $(TSAN_CFLAGS) -o $(TSAN_BIN)/pc_corrigida produtor_consumidor/versao_corrigida.c
	$(CC) $(TSAN_CFLAGS) -o $(TSAN_BIN)/le_prioridade_leitor leitores_escritores/prioridade_leitor.c
	$(CC) $(TSAN_CFLAGS) -o $(TSAN_BIN)/le_prioridade_escritor leitores_escritores/prioridade_escritor.c
	$(CC) $(TSAN_CFLAGS) -o $(TSAN_BIN)/jf_ordenacao jantar_filosofos/versao_ordenacao_recursos.c
	$(CC) $(TSAN_CFLAGS) -o $(TSAN_BIN)/jf_garcom jantar_filosofos/versao_garcom.c
	@falhou=0; \
	for b in pc_corrigida le_prioridade_leitor le_prioridade_escritor jf_ordenacao jf_garcom; do \
		echo "== tsan: $$b =="; \
		TSAN_OPTIONS=halt_on_error=1 ./$(TSAN_BIN)/$$b > /dev/null 2>/tmp/tsan_$$b.log; \
		if [ $$? -ne 0 ]; then \
			echo "  -> ThreadSanitizer reportou algo em $$b (veja /tmp/tsan_$$b.log)"; \
			falhou=1; \
		fi; \
	done; \
	echo; \
	echo "NOTA: em macOS, o runtime do ThreadSanitizer da Apple (clang do Xcode)"; \
	echo "tem interceptors incompletos para sem_wait/sem_post (semaforos POSIX)"; \
	echo "e pode reportar falsos positivos em le_prioridade_leitor/escritor,"; \
	echo "mesmo quando a variavel esta corretamente protegida (compare com"; \
	echo "pthread_mutex, que o TSan trata corretamente em qualquer plataforma)."; \
	echo "Para verificacao definitiva dos semaforos, rode 'make tsan' em Linux."; \
	if [ $$falhou -ne 0 ]; then exit 1; fi

# Roda os binarios corrigidos varias vezes, coleta metricas em CSV e
# gera graficos comparativos (precisa de python3 + matplotlib).
bench: all
	bash bench/run_bench.sh
	python3 bench/plot.py

clean:
	rm -rf $(BIN)
	rm -f bench/results_pc.csv bench/results_le.csv
	rm -f bench/throughput_pc.png bench/wait_times_le.png
