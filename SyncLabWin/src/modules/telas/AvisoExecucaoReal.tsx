import { useStore } from 'zustand'
import type { ExecutorStore } from '@/modules/execucao-real/store'
import { Icon } from '@/shared/ui/Icon'
import { BotaoRodarC } from './BotaoRodarC'
import s from './real.module.css'

/** Cobre a animação enquanto o programa roda ou antes da primeira execução. */
export function AvisoExecucaoReal({ exec }: { exec: ExecutorStore }) {
  const { rodando, execucoes, comando, eventos } = useStore(exec)
  if (!rodando && execucoes > 0) return null
  return (
    <div className={s.aviso}>
      {rodando ? (
        <>
          <div className={s.spinner} role="progressbar" aria-label="Rodando" />
          <div className={s.avisoTitulo}>Rodando {comando}…</div>
          <div className={s.avisoTexto}>{eventos} eventos capturados das threads reais</div>
        </>
      ) : (
        <>
          <span className="secundario"><Icon name="terminal" size={40} /></span>
          <div className={s.avisoTitulo}>Execução real do programa C</div>
          <div className={s.avisoTexto}>{`O app roda ${comando}, grava o que cada thread fez\ne depois anima tudo aqui, passo a passo.`}</div>
          <BotaoRodarC exec={exec} grande />
        </>
      )}
    </div>
  )
}
