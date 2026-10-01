#!/usr/bin/env bash
#
# Testes automatizados de corretude para as versoes CORRIGIDAS dos 3
# problemas classicos. Nao depende do comando `timeout` (ausente por
# padrao no macOS): implementamos um timeout portavel com sleep+kill.
#
# Uso:
#   bash tests/run_tests.sh
#   RUNS=50 bash tests/run_tests.sh   # mais repeticoes
#
set -u

cd "$(dirname "$0")/.."

RUNS="${RUNS:-20}"
BIN="bin"
FALHAS=0
TOTAL=0

run_with_timeout() {
    # run_with_timeout <segundos> <comando...>
    # Retorna o codigo de saida via "return" (nao "echo"), para nao se
    # confundir com redirecionamentos de stdout/stderr feitos pelo chamador.
    local segundos="$1"; shift
    "$@" &
    local pid=$!
    ( sleep "$segundos"; kill -9 "$pid" 2>/dev/null ) &
    local watcher=$!
    wait "$pid" 2>/dev/null
    local rc=$?
    kill "$watcher" 2>/dev/null
    wait "$watcher" 2>/dev/null
    return "$rc"
}

registrar() {
    local nome="$1" ok="$2" detalhe="$3"
    TOTAL=$((TOTAL + 1))
    if [ "$ok" = "1" ]; then
        printf "  [OK]   %-28s %s\n" "$nome" "$detalhe"
    else
        printf "  [FALHA]%-28s %s\n" "$nome" "$detalhe"
        FALHAS=$((FALHAS + 1))
    fi
}

echo "=== Testes de corretude (RUNS=$RUNS) ==="

echo
echo "-- produtor-consumidor (versao corrigida) --"
for i in $(seq 1 "$RUNS"); do
    saida="$(mktemp)"
    "./$BIN/pc_corrigida" > "$saida" 2>&1
    rc=$?
    linha="$(grep -o 'TOTAL_PRODUZIDO=[0-9-]* TOTAL_CONSUMIDO=[0-9-]* SUM_PRODUZIDO=[0-9-]* SUM_CONSUMIDO=[0-9-]*' "$saida")"
    if [ "$rc" -ne 0 ] || [ -z "$linha" ]; then
        registrar "pc_corrigida run $i" 0 "processo falhou (rc=$rc) ou nao imprimiu totais"
        rm -f "$saida"
        continue
    fi
    prod=$(echo "$linha" | sed -E 's/.*TOTAL_PRODUZIDO=([0-9-]+).*/\1/')
    cons=$(echo "$linha" | sed -E 's/.*TOTAL_CONSUMIDO=([0-9-]+).*/\1/')
    sump=$(echo "$linha" | sed -E 's/.*SUM_PRODUZIDO=([0-9-]+).*/\1/')
    sumc=$(echo "$linha" | sed -E 's/.*SUM_CONSUMIDO=([0-9-]+).*/\1/')
    if [ "$prod" = "$cons" ] && [ "$sump" = "$sumc" ]; then
        registrar "pc_corrigida run $i" 1 "produzido=consumido=$prod, somas batem"
    else
        registrar "pc_corrigida run $i" 0 "produzido=$prod consumido=$cons sum_prod=$sump sum_cons=$sumc"
    fi
    rm -f "$saida"
done

echo
echo "-- leitores-escritores --"
for bin in le_prioridade_leitor le_prioridade_escritor; do
    run_with_timeout 15 "./$BIN/$bin" > /dev/null 2>&1
    rc=$?
    if [ "$rc" = "0" ]; then
        registrar "$bin" 1 "saiu com codigo 0"
    else
        registrar "$bin" 0 "saiu com codigo $rc (travou ou crashou)"
    fi
done

echo
echo "-- jantar dos filosofos (solucoes) --"
for bin in jf_ordenacao jf_garcom; do
    saida="$(mktemp)"
    run_with_timeout 15 "./$BIN/$bin" > "$saida" 2>&1
    rc=$?
    if [ "$rc" != "0" ]; then
        registrar "$bin" 0 "saiu com codigo $rc (travou ou crashou)"
        rm -f "$saida"
        continue
    fi
    faltando=$(grep -c "comeu 0 vezes" "$saida")
    if [ "$faltando" = "0" ] && grep -q "sem deadlock" "$saida"; then
        registrar "$bin" 1 "todos os filosofos terminaram sem deadlock"
    else
        registrar "$bin" 0 "nem todos os filosofos terminaram"
    fi
    rm -f "$saida"
done

echo
echo "-- controle negativo: deadlock proposital ainda deve travar --"
for bin in jf_deadlock jf_deadlock_grafo; do
    run_with_timeout 10 "./$BIN/$bin" > /dev/null 2>&1
    rc=$?
    if [ "$rc" = "1" ]; then
        registrar "$bin (deve falhar)" 1 "detectou deadlock (rc=1), como esperado"
    else
        registrar "$bin (deve falhar)" 0 "esperava rc=1 (deadlock detectado), obteve rc=$rc"
    fi
done

echo
echo "=== Resumo: $((TOTAL - FALHAS))/$TOTAL testes OK ==="
if [ "$FALHAS" -gt 0 ]; then
    echo "HOUVE FALHAS."
    exit 1
fi
echo "Tudo passou."
exit 0
