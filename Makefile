CC = gcc
CFLAGS = -Wall -Wextra -O2 -pthread -Iinclude
BIN = bin
HEADERS = include/trace.h include/sem_compat.h

.PHONY: all clean test tsan bench win \
        run-pc-quebrada run-pc-corrigida \
        run-le-leitor run-le-escritor \
        run-jf-deadlock run-jf-deadlock-grafo run-jf-ordenacao run-jf-garcom

all: $(BIN) \
     $(BIN)/pc_quebrada $(BIN)/pc_corrigida \
     $(BIN)/le_prioridade_leitor $(BIN)/le_prioridade_escritor \
     $(BIN)/jf_deadlock $(BIN)/jf_deadlock_grafo $(BIN)/jf_ordenacao $(BIN)/jf_garcom

$(BIN):
	mkdir -p $(BIN)

$(BIN)/pc_quebrada: produtor_consumidor/versao_quebrada.c $(HEADERS)
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/pc_corrigida: produtor_consumidor/versao_corrigida.c $(HEADERS)
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/le_prioridade_leitor: leitores_escritores/prioridade_leitor.c $(HEADERS)
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/le_prioridade_escritor: leitores_escritores/prioridade_escritor.c $(HEADERS)
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/jf_deadlock: jantar_filosofos/versao_deadlock.c $(HEADERS)
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/jf_deadlock_grafo: jantar_filosofos/versao_deadlock_grafo.c $(HEADERS)
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/jf_ordenacao: jantar_filosofos/versao_ordenacao_recursos.c $(HEADERS)
	$(CC) $(CFLAGS) -o $@ $<

$(BIN)/jf_garcom: jantar_filosofos/versao_garcom.c $(HEADERS)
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
TSAN_CFLAGS = -Wall -Wextra -O0 -g -pthread -Iinclude -fsanitize=thread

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
	echo "NOTA: em macOS, sem_init() nativo nao funciona (ENOSYS); por isso os"; \
	echo "semaforos vem de include/sem_compat.h (mutex + cond). Qualquer"; \
	echo "relatorio do TSan aqui deve ser tratado como race real."; \
	if [ $$falhou -ne 0 ]; then exit 1; fi

# Windows: cross-compile com mingw-w64 (brew install mingw-w64).
# Gera bin/win/*.exe estaticos (winpthreads embutido), usados pelo SyncLabWin.
WINCC = x86_64-w64-mingw32-gcc
WINCFLAGS = -Wall -Wextra -O2 -static -Iinclude
WIN_BIN = $(BIN)/win

win:
	mkdir -p $(WIN_BIN)
	$(WINCC) $(WINCFLAGS) -o $(WIN_BIN)/pc_quebrada.exe produtor_consumidor/versao_quebrada.c -lpthread
	$(WINCC) $(WINCFLAGS) -o $(WIN_BIN)/pc_corrigida.exe produtor_consumidor/versao_corrigida.c -lpthread
	$(WINCC) $(WINCFLAGS) -o $(WIN_BIN)/le_prioridade_leitor.exe leitores_escritores/prioridade_leitor.c -lpthread
	$(WINCC) $(WINCFLAGS) -o $(WIN_BIN)/le_prioridade_escritor.exe leitores_escritores/prioridade_escritor.c -lpthread
	$(WINCC) $(WINCFLAGS) -o $(WIN_BIN)/jf_deadlock.exe jantar_filosofos/versao_deadlock.c -lpthread
	$(WINCC) $(WINCFLAGS) -o $(WIN_BIN)/jf_deadlock_grafo.exe jantar_filosofos/versao_deadlock_grafo.c -lpthread
	$(WINCC) $(WINCFLAGS) -o $(WIN_BIN)/jf_ordenacao.exe jantar_filosofos/versao_ordenacao_recursos.c -lpthread
	$(WINCC) $(WINCFLAGS) -o $(WIN_BIN)/jf_garcom.exe jantar_filosofos/versao_garcom.c -lpthread

# Roda os binarios corrigidos varias vezes, coleta metricas em CSV e
# gera graficos comparativos (precisa de python3 + matplotlib).
bench: all
	bash bench/run_bench.sh
	python3 bench/plot.py

clean:
	rm -rf $(BIN)
	rm -f bench/results_pc.csv bench/results_le.csv
	rm -f bench/throughput_pc.png bench/wait_times_le.png
