// Copia os .exe compilados com `make win` (../bin/win) para resources/bin, que vai dentro do app.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const raiz = join(import.meta.dirname, '..')
const origem = join(raiz, '..', 'bin', 'win')
const destino = join(raiz, 'resources', 'bin')
const esperados = [
  'jf_deadlock', 'jf_deadlock_grafo', 'jf_garcom', 'jf_ordenacao',
  'pc_quebrada', 'pc_corrigida', 'le_prioridade_leitor', 'le_prioridade_escritor',
].map((b) => `${b}.exe`)

const faltando = esperados.filter((f) => !existsSync(join(origem, f)))
if (faltando.length > 0) throw new Error(`Faltam binários em ${origem}: ${faltando.join(', ')}. Rode "make win" na raiz.`)

rmSync(destino, { recursive: true, force: true })
mkdirSync(destino, { recursive: true })
for (const f of esperados) cpSync(join(origem, f), join(destino, f))
console.log(`Copiados ${readdirSync(destino).length} binários para ${destino}`)
