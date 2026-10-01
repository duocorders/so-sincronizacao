#!/usr/bin/env python3
"""
Le os CSVs gerados por bench/run_bench.sh e produz dois graficos:
  - bench/throughput_pc.png  : throughput do produtor-consumidor por run
  - bench/wait_times_le.png  : espera media de leitor/escritor, comparando
                                as duas variantes (prioridade ao leitor vs.
                                prioridade ao escritor)

Requer python3 + matplotlib. Se matplotlib nao estiver instalado, imprime
uma mensagem amigavel em vez de um traceback cru.
"""
import csv
import os
import sys

try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
except ImportError:
    print("ERRO: o pacote 'matplotlib' nao esta instalado.")
    print("Instale com: pip3 install matplotlib")
    sys.exit(1)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PC = os.path.join(BASE_DIR, "results_pc.csv")
CSV_LE = os.path.join(BASE_DIR, "results_le.csv")
PNG_PC = os.path.join(BASE_DIR, "throughput_pc.png")
PNG_LE = os.path.join(BASE_DIR, "wait_times_le.png")


def ler_csv(caminho):
    if not os.path.exists(caminho):
        print(f"ERRO: {caminho} nao existe. Rode 'bash bench/run_bench.sh' primeiro.")
        sys.exit(1)
    with open(caminho, newline="") as f:
        return list(csv.DictReader(f))


def plot_throughput_pc():
    linhas = ler_csv(CSV_PC)
    runs = [int(l["run"]) for l in linhas]
    throughput = [int(l["throughput_itens_s"]) for l in linhas]

    plt.figure(figsize=(8, 5))
    plt.bar(runs, throughput, color="#4C72B0")
    plt.xlabel("Execucao")
    plt.ylabel("Itens processados por segundo")
    plt.title("Produtor-Consumidor (versao corrigida) — throughput por execucao")
    plt.tight_layout()
    plt.savefig(PNG_PC)
    print(f"Gerado: {PNG_PC}")


def plot_wait_times_le():
    linhas = ler_csv(CSV_LE)

    leitor_prio = [float(l["espera_media_escritor_ms"]) for l in linhas if l["variante"] == "prioridade_leitor"]
    escritor_prio_escritor = [float(l["espera_media_escritor_ms"]) for l in linhas if l["variante"] == "prioridade_escritor"]
    escritor_prio_leitor = [float(l["espera_media_leitor_ms"]) for l in linhas if l["variante"] == "prioridade_escritor" and l["espera_media_leitor_ms"]]

    media = lambda xs: sum(xs) / len(xs) if xs else 0.0

    categorias = [
        "Espera escritor\n(prioridade leitor)",
        "Espera escritor\n(prioridade escritor)",
        "Espera leitor\n(prioridade escritor)",
    ]
    valores = [media(leitor_prio), media(escritor_prio_escritor), media(escritor_prio_leitor)]
    cores = ["#DD8452", "#55A868", "#C44E52"]

    plt.figure(figsize=(8, 5))
    plt.bar(categorias, valores, color=cores)
    plt.ylabel("Tempo medio de espera (ms)")
    plt.title("Leitores-Escritores — comparacao de espera media entre variantes")
    plt.tight_layout()
    plt.savefig(PNG_LE)
    print(f"Gerado: {PNG_LE}")


if __name__ == "__main__":
    plot_throughput_pc()
    plot_wait_times_le()
