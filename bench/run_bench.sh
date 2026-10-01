#!/usr/bin/env bash
#
# Roda os binarios corrigidos varias vezes e coleta metricas em CSV
# (throughput do produtor-consumidor, tempos medios de espera do
# leitores-escritores). Depois, bench/plot.py gera os graficos.
#
# Uso:
#   bash bench/run_bench.sh
#   RUNS=20 bash bench/run_bench.sh
#
set -u

cd "$(dirname "$0")/.."

RUNS="${RUNS:-10}"
BIN="bin"
OUT_PC="bench/results_pc.csv"
OUT_LE="bench/results_le.csv"

# Timestamp em milissegundos. $SECONDS do bash so tem granularidade de
# 1s (grosseiro demais para o produtor-consumidor, que roda em bem
# menos de 1s), entao usamos python3 — que ja e dependencia do
# bench/plot.py — para um relogio de alta resolucao de forma portavel
# entre Linux e macOS (o `date +%s%3N` do GNU coreutils nao existe no
# BSD date do macOS).
now_ms() {
    python3 -c 'import time; print(int(time.time() * 1000))'
}

echo "=== Benchmark: produtor-consumidor (RUNS=$RUNS) ==="
echo "run,duracao_ms,total_produzido,total_consumido,throughput_itens_s" > "$OUT_PC"
for i in $(seq 1 "$RUNS"); do
    saida="$(mktemp)"
    inicio=$(now_ms)
    "./$BIN/pc_corrigida" > "$saida" 2>&1
    fim=$(now_ms)
    duracao_ms=$((fim - inicio))
    [ "$duracao_ms" -le 0 ] && duracao_ms=1  # evita divisao por zero

    linha="$(grep -o 'TOTAL_PRODUZIDO=[0-9-]* TOTAL_CONSUMIDO=[0-9-]*' "$saida")"
    prod=$(echo "$linha" | sed -E 's/.*TOTAL_PRODUZIDO=([0-9-]+).*/\1/')
    cons=$(echo "$linha" | sed -E 's/.*TOTAL_CONSUMIDO=([0-9-]+).*/\1/')
    throughput=$(( prod * 1000 / duracao_ms ))

    echo "$i,$duracao_ms,$prod,$cons,$throughput" >> "$OUT_PC"
    echo "  run $i: ${duracao_ms}ms, throughput ~${throughput} itens/s"
    rm -f "$saida"
done

echo
echo "=== Benchmark: leitores-escritores (RUNS=$RUNS) ==="
echo "run,variante,espera_media_escritor_ms,espera_media_leitor_ms" > "$OUT_LE"
for i in $(seq 1 "$RUNS"); do
    saida="$(mktemp)"
    "./$BIN/le_prioridade_leitor" > "$saida" 2>&1
    escritor=$(grep "Tempo medio de espera por escritor" "$saida" | sed -E 's/.*: *([0-9.]+) ms/\1/')
    echo "$i,prioridade_leitor,$escritor," >> "$OUT_LE"
    rm -f "$saida"

    saida="$(mktemp)"
    "./$BIN/le_prioridade_escritor" > "$saida" 2>&1
    escritor=$(grep "Tempo medio de espera por escritor" "$saida" | sed -E 's/.*: *([0-9.]+) ms/\1/')
    leitor=$(grep "Tempo medio de espera por leitor" "$saida" | sed -E 's/.*: *([0-9.]+) ms/\1/')
    echo "$i,prioridade_escritor,$escritor,$leitor" >> "$OUT_LE"
    rm -f "$saida"

    echo "  run $i concluido"
done

echo
echo "CSVs gerados: $OUT_PC, $OUT_LE"
