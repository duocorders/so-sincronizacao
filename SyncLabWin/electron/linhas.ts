import { StringDecoder } from 'node:string_decoder'

/** Junta chunks de um pipe e devolve linhas completas, decodificando UTF-8 sem quebrar caracteres. */
export class DivisorLinhas {
  private decoder = new StringDecoder('utf8')
  private resto = ''

  push(chunk: Buffer): string[] {
    this.resto += this.decoder.write(chunk)
    return this.extrair()
  }

  flush(): string[] {
    this.resto += this.decoder.end()
    const linhas = this.extrair()
    if (this.resto !== '') {
      linhas.push(this.resto.replace(/\r/g, ''))
      this.resto = ''
    }
    return linhas
  }

  private extrair(): string[] {
    const partes = this.resto.split('\n')
    this.resto = partes.pop() ?? ''
    return partes.map((l) => l.replace(/\r/g, ''))
  }
}
