import { ProgramBuilder } from './programBuilder'
import type { Cenario, Program, World } from './types'
import type { VersaoId } from './catalogo'
import { criarThread, criarWorld, getReg, getVar, incReg, incVar, setVar } from './world'

// Tradução de Cenarios.swift: cada versão em C vira programas do motor.
// Os números são menores que no C (para caber na tela), mas a lógica é a mesma.

export const NUM_FILOSOFOS = 5
export const GARCOM_SEM = 5
export const BUFFER_SIZE = 5
export const NUM_PRODUTORES = 2
export const NUM_CONSUMIDORES = 2
export const ITENS_POR_PRODUTOR = 4
export const NUM_LEITORES = 4
export const NUM_ESCRITORES = 2
export const RODADAS = 2

export function criarCenario(v: VersaoId): Cenario {
  switch (v) {
    case 'jfDeadlock': return filosofos('deadlock')
    case 'jfGrafo': return filosofos('grafo')
    case 'jfGarcom': return filosofos('garcom')
    case 'jfOrdenacao': return filosofos('ordenacao')
    case 'pcQuebrada': return produtorConsumidor(false)
    case 'pcCorrigida': return produtorConsumidor(true)
    case 'lePrioLeitor': return leitoresPrioridadeLeitor()
    case 'lePrioEscritor': return leitoresPrioridadeEscritor()
  }
}

// MARK: - Jantar dos Filósofos

type ModoJF = 'deadlock' | 'grafo' | 'garcom' | 'ordenacao'

function filosofos(modo: ModoJF): Cenario {
  const n = NUM_FILOSOFOS
  const refeicoes = modo === 'grafo' ? 6 : 3
  const sems = Array.from({ length: n }, (_, i) => ({ nome: `garfo[${i}]`, valor: 1, binario: true }))
  sems.push({ nome: 'garcom', valor: n - 1, binario: false })
  const w = criarWorld(sems)

  const programas: Program[] = []
  for (let i = 0; i < n; i++) {
    const esq = i
    const dir = (i + 1) % n
    const [primeiro, segundo] = modo === 'ordenacao' ? [Math.min(esq, dir), Math.max(esq, dir)] : [esq, dir]
    const b = new ProgramBuilder()
    b.label('loop')
    b.jumpIf('fim', (w, t) => getReg(w, t, 'refeicoes') >= refeicoes)
    b.act('pensar();', '{t} pensa.', (w, t) => { w.threads[t].fase = 'pensando' })
    b.act('/* fica com fome */', '{t} fica com fome.', (w, t) => { w.threads[t].fase = 'comFome' })
    if (modo === 'garcom') {
      b.wait(GARCOM_SEM, 'sem_wait(&garcom);', `{t} pede permissão ao garçom (no máx. ${n - 1} à mesa).`)
    }
    const lado1 = primeiro === esq ? 'esquerdo' : 'direito'
    const lado2 = segundo === esq ? 'esquerdo' : 'direito'
    b.wait(primeiro, `pthread_mutex_lock(&garfo[${primeiro}]);`, `{t} pega o garfo ${lado1} (${primeiro}).`)
    if (modo === 'deadlock') {
      b.act('pthread_barrier_wait(&barreira);', '{t} chega na barreira.', (w) => incVar(w, 'barreira'))
      b.await('pthread_barrier_wait(&barreira);', 'Barreira liberada para {t}.', (w) => getVar(w, 'barreira') >= n)
    }
    b.wait(segundo, `pthread_mutex_lock(&garfo[${segundo}]);`, `{t} pega o garfo ${lado2} (${segundo}).`)
    b.act('comer();', '{t} come.', (w, t) => {
      w.threads[t].fase = 'comendo'
      incReg(w, t, 'refeicoes')
      incVar(w, 'refeicoes')
    })
    b.post(segundo, `pthread_mutex_unlock(&garfo[${segundo}]);`, `{t} devolve o garfo ${segundo}.`)
    b.post(primeiro, `pthread_mutex_unlock(&garfo[${primeiro}]);`, `{t} devolve o garfo ${primeiro}.`)
    if (modo === 'garcom') b.post(GARCOM_SEM, 'sem_post(&garcom);', '{t} libera a vaga do garçom.')
    b.jump('loop')
    b.label('fim')
    b.end(`{t} terminou suas ${refeicoes} refeições.`)
    programas.push(b.p)
    w.threads.push(criarThread({ id: i, nome: `F${i}`, papel: 'filosofo', prog: i }))
  }
  return { world: w, programas }
}

// MARK: - Produtor-Consumidor

function itemID(w: World, t: number): number {
  return (w.threads[t].regs['idx'] + 1) * 10 + getReg(w, t, 'n') + 1
}

function buffer(w: World): number[] {
  return w.arrays['buffer']
}

/** count++ / count-- desmontado em ler → somar → escrever (a raiz da race condition). */
function incrementoNaoAtomico(b: ProgramBuilder, delta: number): void {
  const op = delta > 0 ? 'count++' : 'count--'
  const sinal = delta > 0 ? '+' : '-'
  b.act(`${op};  // 1/3: reg = count`, (w, t) => `${w.threads[t].nome} lê count = ${getVar(w, 'count')} para um registrador.`,
    (w, t) => { w.threads[t].regs['reg'] = getVar(w, 'count') })
  b.act(`${op};  // 2/3: reg = reg ${sinal} 1`, (w, t) => `${w.threads[t].nome} calcula ${w.threads[t].regs['reg']} ${sinal} 1 no registrador.`,
    (w, t) => { w.threads[t].regs['reg'] += delta })
  b.act(`${op};  // 3/3: count = reg`, (w, t) => {
    const novo = w.threads[t].regs['reg']
    const esperado = getVar(w, 'count') + delta
    const perda = novo !== esperado ? ` ⚠️ count já era ${getVar(w, 'count')}: uma atualização foi PERDIDA.` : ''
    return `${w.threads[t].nome} escreve count = ${novo}.${perda}`
  }, (w, t) => {
    if (w.threads[t].regs['reg'] !== getVar(w, 'count') + delta) incVar(w, 'perdidas')
    setVar(w, 'count', w.threads[t].regs['reg'])
    delete w.threads[t].regs['reg']
  })
}

function produtorConsumidor(corrigida: boolean): Cenario {
  const S = BUFFER_SIZE
  const w = criarWorld([{ nome: 'mutex', valor: 1, binario: true }], ['not_full', 'not_empty'])
  w.arrays['buffer'] = Array<number>(S).fill(0)
  setVar(w, 'esperado', NUM_PRODUTORES * ITENS_POR_PRODUTOR)
  const mutex = 0, notFull = 0, notEmpty = 1
  const programas: Program[] = []

  // Produtor
  {
    const b = new ProgramBuilder()
    b.label('loop')
    b.jumpIf('fim', (w, t) => getReg(w, t, 'n') >= ITENS_POR_PRODUTOR)
    b.act('item = produzir();', (w, t) => `${w.threads[t].nome} produz o item ${itemID(w, t)}.`,
      (w, t) => { w.threads[t].regs['item'] = itemID(w, t); w.threads[t].fase = 'produzindo' })
    if (corrigida) {
      b.wait(mutex, 'pthread_mutex_lock(&mutex);', '{t} trava o mutex.')
      b.label('check')
      b.jumpIf('put', (w) => getVar(w, 'count') < S)
      b.condWait(notFull, mutex, 'while (count == BUFFER_SIZE) pthread_cond_wait(&not_full, &mutex);',
        'Buffer cheio: {t} solta o mutex e dorme em not_full.')
      b.jump('check')
      b.label('put')
      b.act('buffer[in] = item; in = (in+1) % N; count++;',
        (w, t) => `${w.threads[t].nome} coloca o item ${w.threads[t].regs['item']} na posição ${getVar(w, 'in')}.`,
        (w, t) => {
          buffer(w)[getVar(w, 'in')] = w.threads[t].regs['item']
          setVar(w, 'in', (getVar(w, 'in') + 1) % S)
          incVar(w, 'count')
          incVar(w, 'produzidos')
          incReg(w, t, 'n')
        })
      b.add({ tipo: 'signal', cv: notEmpty }, 'pthread_cond_signal(&not_empty);', '{t} acorda um consumidor (not_empty).')
      b.post(mutex, 'pthread_mutex_unlock(&mutex);', '{t} solta o mutex.')
    } else {
      b.await('while (count == BUFFER_SIZE) ;', '{t} vê espaço no buffer.', (w) => getVar(w, 'count') < S)
      b.act('buffer[in] = item;',
        (w, t) => `${w.threads[t].nome} escreve o item ${w.threads[t].regs['item']} em buffer[${getVar(w, 'in')}].`,
        (w, t) => {
          w.threads[t].regs['pos'] = getVar(w, 'in')
          buffer(w)[getVar(w, 'in')] = w.threads[t].regs['item']
        })
      b.act('in = (in + 1) % BUFFER_SIZE;', '{t} avança in.', (w) => setVar(w, 'in', (getVar(w, 'in') + 1) % S))
      incrementoNaoAtomico(b, +1)
      b.act('/* fim do put */', '{t} terminou de produzir este item.', (w, t) => {
        incVar(w, 'produzidos')
        incReg(w, t, 'n')
      })
    }
    b.jump('loop')
    b.label('fim')
    b.end()
    programas.push(b.p)
  }
  // Consumidor
  {
    const b = new ProgramBuilder()
    b.label('loop')
    b.jumpIf('fim', (w, t) => getReg(w, t, 'n') >= ITENS_POR_PRODUTOR)
    if (corrigida) {
      b.wait(mutex, 'pthread_mutex_lock(&mutex);', '{t} trava o mutex.')
      b.label('check')
      b.jumpIf('get', (w) => getVar(w, 'count') > 0)
      b.condWait(notEmpty, mutex, 'while (count == 0) pthread_cond_wait(&not_empty, &mutex);',
        'Buffer vazio: {t} solta o mutex e dorme em not_empty.')
      b.jump('check')
      b.label('get')
      b.act('item = buffer[out]; out = (out+1) % N; count--;',
        (w, t) => `${w.threads[t].nome} retira o item ${buffer(w)[getVar(w, 'out')]} da posição ${getVar(w, 'out')}.`,
        (w, t) => {
          w.threads[t].regs['item'] = buffer(w)[getVar(w, 'out')]
          buffer(w)[getVar(w, 'out')] = 0
          setVar(w, 'out', (getVar(w, 'out') + 1) % S)
          incVar(w, 'count', -1)
          incVar(w, 'consumidos')
          incReg(w, t, 'n')
          w.threads[t].fase = 'consumindo'
        })
      b.add({ tipo: 'signal', cv: notFull }, 'pthread_cond_signal(&not_full);', '{t} acorda um produtor (not_full).')
      b.post(mutex, 'pthread_mutex_unlock(&mutex);', '{t} solta o mutex.')
    } else {
      b.await('while (count == 0) ;', '{t} vê item no buffer.', (w) => getVar(w, 'count') > 0)
      b.act('item = buffer[out];',
        (w, t) => `${w.threads[t].nome} lê buffer[${getVar(w, 'out')}] = ${buffer(w)[getVar(w, 'out')]}.`,
        (w, t) => {
          w.threads[t].regs['item'] = buffer(w)[getVar(w, 'out')]
          w.threads[t].regs['pos'] = getVar(w, 'out')
          buffer(w)[getVar(w, 'out')] = 0
        })
      b.act('out = (out + 1) % BUFFER_SIZE;', '{t} avança out.', (w) => setVar(w, 'out', (getVar(w, 'out') + 1) % S))
      incrementoNaoAtomico(b, -1)
      b.act('consumir(item);', '{t} consome o item.', (w, t) => {
        incVar(w, 'consumidos')
        incReg(w, t, 'n')
      })
    }
    b.jump('loop')
    b.label('fim')
    b.end()
    programas.push(b.p)
  }

  let id = 0
  for (let i = 0; i < NUM_PRODUTORES; i++) {
    w.threads.push(criarThread({ id: id++, nome: `P${i}`, papel: 'produtor', prog: 0, regs: { idx: i } }))
  }
  for (let i = 0; i < NUM_CONSUMIDORES; i++) {
    w.threads.push(criarThread({ id: id++, nome: `C${i}`, papel: 'consumidor', prog: 1, regs: { idx: i } }))
  }
  return { world: w, programas }
}

// MARK: - Leitores-Escritores

function entrarLendo(b: ProgramBuilder): void {
  b.act('ler(dado);', (w, t) => `${w.threads[t].nome} começa a ler (leitores dentro: ${getVar(w, 'lendo') + 1}).`, (w, t) => {
    incVar(w, 'lendo')
    w.threads[t].fase = 'lendo'
    if (getVar(w, 'escrevendo') > 0) incVar(w, 'violacoes')
  })
  b.act('/* fim da leitura */', '{t} termina de ler.', (w, t) => { incVar(w, 'lendo', -1); w.threads[t].fase = 'fora' })
}

function escrever(b: ProgramBuilder): void {
  b.act('escrever(dado);', '{t} começa a escrever (acesso exclusivo).', (w, t) => {
    incVar(w, 'escrevendo')
    w.threads[t].fase = 'escrevendo'
    if (getVar(w, 'lendo') > 0 || getVar(w, 'escrevendo') > 1) incVar(w, 'violacoes')
  })
  b.act('/* fim da escrita */', '{t} termina de escrever.', (w, t) => {
    incVar(w, 'escrevendo', -1)
    incVar(w, 'escritas')
    w.threads[t].fase = 'fora'
  })
}

function adicionarThreads(w: World, leitor: number, escritor: number): void {
  for (let i = 0; i < NUM_LEITORES; i++) {
    w.threads.push(criarThread({ id: w.threads.length, nome: `L${i}`, papel: 'leitor', prog: leitor, fase: 'fora' }))
  }
  for (let i = 0; i < NUM_ESCRITORES; i++) {
    w.threads.push(criarThread({ id: w.threads.length, nome: `E${i}`, papel: 'escritor', prog: escritor, fase: 'fora' }))
  }
}

function laco(b: ProgramBuilder): void {
  b.label('loop')
  b.jumpIf('fim', (w, t) => getReg(w, t, 'r') >= RODADAS)
  b.act('/* quer acessar */', '{t} quer acessar o dado.', (w, t) => {
    w.threads[t].fase = 'quer'
    incReg(w, t, 'r')
  })
}

function fimLaco(b: ProgramBuilder): void {
  b.jump('loop')
  b.label('fim')
  b.end()
}

function contador(nome: string, delta: number) {
  return [
    (w: World, t: number) => `${w.threads[t].nome}: ${nome} = ${getVar(w, nome) + delta}.`,
    (w: World) => incVar(w, nome, delta),
  ] as const
}

function leitoresPrioridadeLeitor(): Cenario {
  const w = criarWorld([{ nome: 'mutex', valor: 1, binario: true }, { nome: 'wrt', valor: 1, binario: false }])
  const mutex = 0, wrt = 1

  const l = new ProgramBuilder()
  laco(l)
  l.wait(mutex, 'sem_wait(&mutex);', '{t} trava mutex.')
  l.act('read_count++;', ...contador('read_count', +1))
  l.jumpIf('naoPrimeiro', (w) => getVar(w, 'read_count') !== 1)
  l.wait(wrt, 'if (read_count == 1) sem_wait(&wrt);', '{t} é o PRIMEIRO leitor: bloqueia escritores (wrt).')
  l.label('naoPrimeiro')
  l.post(mutex, 'sem_post(&mutex);', '{t} solta mutex.')
  entrarLendo(l)
  l.wait(mutex, 'sem_wait(&mutex);', '{t} trava mutex.')
  l.act('read_count--;', ...contador('read_count', -1))
  l.jumpIf('naoUltimo', (w) => getVar(w, 'read_count') !== 0)
  l.post(wrt, 'if (read_count == 0) sem_post(&wrt);', '{t} é o ÚLTIMO leitor: libera escritores (wrt).')
  l.label('naoUltimo')
  l.post(mutex, 'sem_post(&mutex);', '{t} solta mutex.')
  fimLaco(l)

  const e = new ProgramBuilder()
  laco(e)
  e.wait(wrt, 'sem_wait(&wrt);', '{t} obtém wrt.')
  escrever(e)
  e.post(wrt, 'sem_post(&wrt);', '{t} libera wrt.')
  fimLaco(e)

  adicionarThreads(w, 0, 1)
  return { world: w, programas: [l.p, e.p] }
}

function leitoresPrioridadeEscritor(): Cenario {
  const w = criarWorld([
    { nome: 'mutex1', valor: 1, binario: true },
    { nome: 'mutex2', valor: 1, binario: true },
    { nome: 'wrt', valor: 1, binario: false },
    { nome: 'read_try', valor: 1, binario: false },
  ])
  const m1 = 0, m2 = 1, wrt = 2, readTry = 3

  const l = new ProgramBuilder()
  laco(l)
  l.wait(readTry, 'sem_wait(&read_try);', '{t} passa por read_try (bloqueia se há escritor esperando).')
  l.wait(m1, 'sem_wait(&mutex1);', '{t} trava mutex1.')
  l.act('read_count++;', ...contador('read_count', +1))
  l.jumpIf('naoPrimeiro', (w) => getVar(w, 'read_count') !== 1)
  l.wait(wrt, 'if (read_count == 1) sem_wait(&wrt);', '{t} é o primeiro leitor: bloqueia escritores.')
  l.label('naoPrimeiro')
  l.post(m1, 'sem_post(&mutex1);', '{t} solta mutex1.')
  l.post(readTry, 'sem_post(&read_try);', '{t} libera read_try.')
  entrarLendo(l)
  l.wait(m1, 'sem_wait(&mutex1);', '{t} trava mutex1.')
  l.act('read_count--;', ...contador('read_count', -1))
  l.jumpIf('naoUltimo', (w) => getVar(w, 'read_count') !== 0)
  l.post(wrt, 'if (read_count == 0) sem_post(&wrt);', '{t} é o último leitor: libera escritores.')
  l.label('naoUltimo')
  l.post(m1, 'sem_post(&mutex1);', '{t} solta mutex1.')
  fimLaco(l)

  const e = new ProgramBuilder()
  laco(e)
  e.wait(m2, 'sem_wait(&mutex2);', '{t} trava mutex2.')
  e.act('write_count++;', ...contador('write_count', +1))
  e.jumpIf('naoPrimeiro', (w) => getVar(w, 'write_count') !== 1)
  e.wait(readTry, 'if (write_count == 1) sem_wait(&read_try);', '{t} é o primeiro escritor: barra NOVOS leitores.')
  e.label('naoPrimeiro')
  e.post(m2, 'sem_post(&mutex2);', '{t} solta mutex2.')
  e.wait(wrt, 'sem_wait(&wrt);', '{t} obtém wrt.')
  escrever(e)
  e.post(wrt, 'sem_post(&wrt);', '{t} libera wrt.')
  e.wait(m2, 'sem_wait(&mutex2);', '{t} trava mutex2.')
  e.act('write_count--;', ...contador('write_count', -1))
  e.jumpIf('naoUltimo', (w) => getVar(w, 'write_count') !== 0)
  e.post(readTry, 'if (write_count == 0) sem_post(&read_try);', '{t} é o último escritor: libera leitores.')
  e.label('naoUltimo')
  e.post(m2, 'sem_post(&mutex2);', '{t} solta mutex2.')
  fimLaco(e)

  adicionarThreads(w, 0, 1)
  return { world: w, programas: [l.p, e.p] }
}
