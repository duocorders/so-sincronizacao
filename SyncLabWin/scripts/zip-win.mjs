// Gera dist/SyncLab-Windows.zip com a pasta SyncLab/ (win-unpacked) e o LEIA-ME.txt.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const raiz = join(import.meta.dirname, '..')
const dist = join(raiz, 'dist')
const origem = join(dist, 'win-unpacked')
if (!existsSync(origem)) throw new Error(`Não encontrei ${origem}. Rode electron-builder antes.`)

const staging = join(dist, 'zip')
rmSync(staging, { recursive: true, force: true })
mkdirSync(staging, { recursive: true })
cpSync(origem, join(staging, 'SyncLab'), { recursive: true })
cpSync(join(raiz, 'LEIA-ME.txt'), join(staging, 'LEIA-ME.txt'))

const zip = join(dist, 'SyncLab-Windows.zip')
rmSync(zip, { force: true })
execFileSync('zip', ['-qry', zip, 'SyncLab', 'LEIA-ME.txt'], { cwd: staging })
rmSync(staging, { recursive: true, force: true })
console.log(`Gerado: ${zip}`)
