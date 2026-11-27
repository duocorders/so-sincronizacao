import { useEffect, useRef } from 'react'
import { useStore } from 'zustand'
import type { TipoLinha } from '@/modules/engine'
import type { ExecutorStore } from '@/modules/execucao-real/store'
import s from './real.module.css'

const COR: Record<TipoLinha, string> = {
  normal: 'var(--texto-console)',
  sucesso: 'var(--verde)',
  erro: 'var(--vermelho)',
  sistema: 'var(--ciano)',
}

export function ConsoleC({ exec }: { exec: ExecutorStore }) {
  const linhas = useStore(exec, (st) => st.linhas)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [linhas.length])
  return (
    <div className={`${s.console} selecionavel`} ref={ref}>
      {linhas.length === 0 && <div className={s.consoleVazio}>A saída do printf aparece aqui.</div>}
      {linhas.map((l) => (
        <div key={l.id} className={s.linha} style={{ color: COR[l.tipo] }}>{l.texto === '' ? ' ' : l.texto}</div>
      ))}
    </div>
  )
}
