import { join } from 'node:path'

interface Ambiente {
  empacotado: boolean
  plataforma: NodeJS.Platform
  resourcesPath: string
  appPath: string
}

/**
 * Onde está o binário C de uma versão:
 * - app empacotado: <resources>/bin/<binario>.exe
 * - dev no Windows: <repo>/bin/win/<binario>.exe
 * - dev no Mac/Linux: <repo>/bin/<binario>
 */
export function caminhoBinario(binario: string, amb: Ambiente): string {
  if (amb.empacotado) return join(amb.resourcesPath, 'bin', `${binario}.exe`)
  const repo = join(amb.appPath, '..')
  return amb.plataforma === 'win32' ? join(repo, 'bin', 'win', `${binario}.exe`) : join(repo, 'bin', binario)
}
