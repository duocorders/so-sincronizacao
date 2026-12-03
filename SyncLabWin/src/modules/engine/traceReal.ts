import type { VersaoId } from './catalogo'
import { VERSOES } from './catalogo'
import { encontrarCiclo } from './grafo'
import { INDICE_GARCOM, NUM_FILOSOFOS, TAMANHO_BUFFER } from './programaC'
import type { Aresta, Snapshot, World } from './types'
import { criarThread, criarWorld, getVar, incReg, incVar, setVar } from './world'

/**
 * Converte os eventos "@@ ..." emitidos pelos programas C (include/trace.h)
 * em Snapshots (uma foto do estado por evento) que a tela anima (tradução de TraceReal.swift).
 */
export class TraceReal {
  readonly versao: VersaoId
  private w: World
  private indicePorNome = new Map<string, number>()
  private esperandoGarfo = new Map<number, number>() // thread -> garfo que tenta pegar
  private esperandoGarcom = new Set<number>()
  private aguardando = new Set<number>() // LE: pediu acesso e ainda não entrou
  readonly passos: Snapshot[] = []

  constructor(versao: VersaoId) {
    this.versao = versao
    let nomes: string[]
    switch (VERSOES[versao].problema) {
      case 'filosofos': {
        const sems = Array.from({ length: NUM_FILOSOFOS }, (_, i) => ({ nome: `garfo[${i}]`, valor: 1, binario: true }))
        sems.push({ nome: 'garcom', valor: NUM_FILOSOFOS - 1, binario: false })
        this.w = criarWorld(sems)
        nomes = Array.from({ length: NUM_FILOSOFOS }, (_, i) => `F${i}`)
        break
      }
      case 'produtorConsumidor':
        this.w = criarWorld([{ nome: 'mutex', valor: 1, binario: true }], ['not_full', 'not_empty'])
        this.w.arrays['buffer'] = Array<number>(TAMANHO_BUFFER).fill(0)
        setVar(this.w, 'esperado', 80_000)
        nomes = [1, 2, 3, 4].map((i) => `P${i}`).concat([1, 2, 3, 4].map((i) => `C${i}`))
        break
      case 'leitoresEscritores':
        this.w = criarWorld([])
        nomes = [1, 2, 3, 4, 5, 6].map((i) => `L${i}`).concat([1, 2, 3].map((i) => `E${i}`))
        break
    }
    nomes.forEach((n, i) => {
      const papel = ({ F: 'filosofo', P: 'produtor', C: 'consumidor', L: 'leitor' } as Record<string, string>)[n[0]] ?? 'escritor'
      this.w.threads.push(criarThread({ id: i, nome: n, papel, fase: papel === 'filosofo' ? 'pensando' : 'fora' }))
      this.indicePorNome.set(n, i)
    })
    this.registrar(null, `Programa C iniciado: ${nomes.length} threads reais (pthreads).`, `./bin/${VERSOES[versao].binario}`)
  }

  // MARK: - Entrada

  processar(linha: string): void {
    const p = linha.split(' ').filter((x) => x !== '')
    const ev = p[0]
    if (!ev || p.length < 2) return
    const t = this.indicePorNome.get(p[1])
    if (t === undefined) return
    const nome = p[1]
    const n = p.slice(2).map((x) => Number.parseInt(x, 10)).filter((x) => Number.isInteger(x))
    const w = this.w
    const th = w.threads[t]

    switch (ev) {
      // Filósofos
      case 'PENSA':
        th.fase = 'pensando'
        this.registrar(t, `${nome} pensa.`, 'pensar();')
        break
      case 'FOME':
        th.fase = 'comFome'
        this.registrar(t, `${nome} fica com fome.`, '/* fica com fome */')
        break
      case 'ESPERA': {
        if (n.length !== 1) break
        this.esperandoGarfo.set(t, n[0])
        const dono = w.semDono[n[0]]
        const txt = dono !== null
          ? `${nome} tenta o garfo ${n[0]}, que está com ${w.threads[dono].nome}: BLOQUEIA.`
          : `${nome} tenta pegar o garfo ${n[0]}.`
        this.registrar(t, txt, `pthread_mutex_lock(&garfo[${n[0]}]);`)
        break
      }
      case 'PEGA':
        if (n.length !== 1) break
        this.esperandoGarfo.delete(t)
        w.semDono[n[0]] = t
        w.sems[n[0]] = 0
        this.registrar(t, `${nome} pega o garfo ${n[0]}.`, `pthread_mutex_lock(&garfo[${n[0]}]);`)
        break
      case 'SOLTA':
        if (n.length !== 1) break
        w.semDono[n[0]] = null
        w.sems[n[0]] = 1
        this.registrar(t, `${nome} devolve o garfo ${n[0]}.`, `pthread_mutex_unlock(&garfo[${n[0]}]);`)
        break
      case 'COME':
        th.fase = 'comendo'
        incReg(w, t, 'refeicoes')
        incVar(w, 'refeicoes')
        this.registrar(t, `${nome} come (refeição ${th.regs['refeicoes']}).`, 'comer();')
        break
      case 'GARCOM_ESPERA':
        this.esperandoGarcom.add(t)
        this.registrar(t, `${nome} pede permissão ao garçom (vagas: ${w.sems[INDICE_GARCOM]}).`, 'sem_wait(&garcom);')
        break
      case 'GARCOM_ENTRA':
        this.esperandoGarcom.delete(t)
        w.sems[INDICE_GARCOM] -= 1
        this.registrar(t, `Garçom deixa ${nome} tentar comer.`, 'sem_wait(&garcom);')
        break
      case 'GARCOM_SAI':
        w.sems[INDICE_GARCOM] += 1
        this.registrar(t, `${nome} libera a vaga do garçom.`, 'sem_post(&garcom);')
        break

      // Produtor-Consumidor
      case 'PUT':
        if (n.length !== 3) break
        w.arrays['buffer'][n[0]] = n[1]
        setVar(w, 'in', (n[0] + 1) % TAMANHO_BUFFER)
        incVar(w, 'produzidos')
        th.fase = 'produzindo'
        this.atualizarCount(n[2])
        this.registrar(t, `${nome} coloca o item ${n[1]} em buffer[${n[0]}] → count = ${n[2]}.`,
          'buffer[in] = item; in = (in + 1) % TAMANHO_BUFFER; count++;')
        break
      case 'GET':
        if (n.length !== 3) break
        w.arrays['buffer'][n[0]] = 0
        setVar(w, 'out', (n[0] + 1) % TAMANHO_BUFFER)
        incVar(w, 'consumidos')
        th.fase = 'consumindo'
        this.atualizarCount(n[2])
        this.registrar(t, `${nome} retira o item ${n[1]} de buffer[${n[0]}] → count = ${n[2]}.`,
          'item = buffer[out]; out = (out + 1) % TAMANHO_BUFFER; count--;')
        break
      case 'DORME': {
        const cv = p.length > 2 && p[2] === 'not_empty' ? 1 : 0
        w.cvFilas[cv].push(t)
        th.cvEspera = cv
        this.registrar(t, `${nome} dorme em ${w.cvNomes[cv]} (buffer ${cv === 0 ? 'cheio' : 'vazio'}).`,
          `pthread_cond_wait(&${w.cvNomes[cv]}, &mutex);`)
        break
      }
      case 'ACORDA':
        if (th.cvEspera !== null) w.cvFilas[th.cvEspera] = w.cvFilas[th.cvEspera].filter((x) => x !== t)
        th.cvEspera = null
        this.registrar(t, `${nome} acorda e readquire o mutex.`, 'pthread_cond_wait(...) retorna')
        break

      // Leitores-Escritores
      case 'QUER':
        this.aguardando.add(t)
        th.fase = 'quer'
        this.registrar(t, `${nome} quer acessar o dado.`, th.papel === 'leitor' ? 'sem_wait(...);  // entrada do leitor' : 'sem_wait(&wrt);')
        break
      case 'LE':
        this.aguardando.delete(t)
        th.fase = 'lendo'
        incVar(w, 'lendo')
        setVar(w, 'read_count', getVar(w, 'lendo'))
        if (getVar(w, 'escrevendo') > 0) incVar(w, 'violacoes')
        this.registrar(t, `${nome} começa a ler (leitores dentro: ${getVar(w, 'lendo')}).`, 'ler(dado);')
        break
      case 'ESCREVE':
        this.aguardando.delete(t)
        th.fase = 'escrevendo'
        incVar(w, 'escrevendo')
        if (getVar(w, 'lendo') > 0 || getVar(w, 'escrevendo') > 1) incVar(w, 'violacoes')
        this.registrar(t, `${nome} escreve (acesso exclusivo).`, 'dado_compartilhado += 1;')
        break
      case 'SAI':
        if (th.fase === 'lendo') { incVar(w, 'lendo', -1); setVar(w, 'read_count', getVar(w, 'lendo')) }
        if (th.fase === 'escrevendo') { incVar(w, 'escrevendo', -1); incVar(w, 'escritas') }
        th.fase = 'fora'
        this.registrar(t, `${nome} sai do dado.`, th.papel === 'leitor' ? 'read_count--;' : 'sem_post(&wrt);')
        break

      case 'FIM':
        th.terminou = true
        th.fase = 'fim'
        this.registrar(t, `${nome} terminou.`, 'return NULL;')
        break
      default:
        break
    }
  }

  /**
   * Chamado quando o programa termina; `deadlock` vem da própria saída do C.
   * Só conta como concluído se saiu com código 0: parado pelo usuário (null), falha ao abrir
   * ou erro no meio não provam que deu tudo certo.
   */
  finalizar(deadlock: boolean, codigo: number | null): void {
    const concluido = !deadlock && codigo === 0
    const ultimo = this.passos[this.passos.length - 1] ?? this.snapshot(null, '', '')
    this.passos.push({
      ...ultimo,
      texto: deadlock ? 'O programa C detectou DEADLOCK e encerrou.'
        : concluido ? 'Programa C terminou: código 0'
        : `O programa C não chegou ao fim (${codigo === null ? 'interrompido' : `código ${codigo}`}).`,
      linhaC: '',
      ator: null,
      travado: deadlock,
      concluido,
    })
  }

  // MARK: - Interno

  private atualizarCount(reportado: number): void {
    const esperado = getVar(this.w, 'produzidos') - getVar(this.w, 'consumidos')
    if (reportado !== esperado && reportado !== getVar(this.w, 'count')) incVar(this.w, 'perdidas')
    setVar(this.w, 'count', reportado)
  }

  private registrar(ator: number | null, texto: string, c: string): void {
    for (const i of this.bloqueadas()) this.w.threads[i].passosBloqueado += 1
    this.passos.push(this.snapshot(ator, texto, c))
  }

  private bloqueadas(): Set<number> {
    const w = this.w
    const b = new Set<number>()
    for (const [t, g] of this.esperandoGarfo) {
      if (w.semDono[g] !== null && w.semDono[g] !== t) b.add(t)
    }
    if (w.sems.length > 0 && this.versao === 'jfGarcom' && w.sems[INDICE_GARCOM] === 0) {
      for (const t of this.esperandoGarcom) b.add(t)
    }
    for (const th of w.threads) if (th.cvEspera !== null) b.add(th.id)
    for (const t of this.aguardando) b.add(t)
    return b
  }

  private snapshot(ator: number | null, texto: string, c: string): Snapshot {
    const w = this.w
    const arestas: Aresta[] = []
    for (const [t, g] of [...this.esperandoGarfo].sort((a, b) => a[0] - b[0])) {
      const dono = w.semDono[g]
      if (dono !== null && dono !== t) arestas.push({ de: t, para: dono })
    }
    const b = this.bloqueadas()
    const status = w.threads.map((th) => {
      if (th.terminou) return 'terminou'
      if (th.cvEspera !== null) return `dormindo em ${w.cvNomes[th.cvEspera]}`
      const g = this.esperandoGarfo.get(th.id)
      if (g !== undefined) return b.has(th.id) ? `bloqueado em garfo[${g}]` : `pegando garfo[${g}]`
      if (this.esperandoGarcom.has(th.id)) return b.has(th.id) ? 'bloqueado no garçom' : 'pedindo ao garçom'
      if (this.aguardando.has(th.id)) return 'aguardando acesso'
      return th.fase
    })
    return {
      world: structuredClone(w),
      ator,
      texto,
      linhaC: c,
      arestas,
      ciclo: encontrarCiclo(arestas),
      travado: false,
      concluido: w.threads.every((th) => th.terminou),
      statusThreads: status,
      bloqueadas: [...b].sort((x, y) => x - y),
    }
  }
}

export type TipoLinha = 'normal' | 'sucesso' | 'erro' | 'sistema'

/** Cor de uma linha do printf no console (mesmas regras de ExecutorC.adicionar). */
export function classificar(texto: string): Exclude<TipoLinha, 'sistema'> {
  const t = texto.toUpperCase()
  if (t.includes('DEADLOCK DETECTADO') || t.includes('INCONSISTENTE') || t.includes('NAO BATE')) return 'erro'
  if (t.includes('COMENDO') || t.includes('SEM DEADLOCK') || t.includes('SEMPRE IDENTICO')) return 'sucesso'
  return 'normal'
}
