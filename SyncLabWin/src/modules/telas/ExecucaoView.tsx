import type { ReactNode } from 'react'
import { VERSOES } from '@/modules/engine'
import { useTocar, type SimulacaoStore } from '@/modules/simulacao/store'
import { Splitter } from '@/shared/ui/Splitter'
import { Banner } from './Banner'
import { ControlesView, alternarTocar } from './ControlesView'
import { ExplicacaoCard } from './ExplicacaoCard'
import { PainelLateral } from './PainelLateral'
import { VisualProblema } from './problemas/VisualProblema'
import { useAtalhos } from './useAtalhos'
import s from './telas.module.css'

interface Props {
  sim: SimulacaoStore
  /** Itens do modo Execução real (opcionais). */
  real?: {
    overlay: ReactNode
    console: ReactNode
    acao: ReactNode
    rodarC: () => void
  }
}

/** Tela genérica de execução (tradução de `ExecucaoView`). */
export function ExecucaoView({ sim, real }: Props) {
  useTocar(sim)
  useAtalhos({
    alternarTocar: () => alternarTocar(sim),
    avancar: () => sim.getState().avancar(),
    voltar: () => sim.getState().voltar(),
    rodarC: real?.rodarC,
  })
  const versao = sim.getState().versao

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Banner sim={sim} />
      <Splitter
        left={
          <div className={s.rolagem}>
            <div className={s.coluna}>
              <ExplicacaoCard versao={versao} />
              <div className={s.areaCentral} data-problema={VERSOES[versao].problema}>
                <VisualProblema sim={sim} />
                {real?.overlay}
              </div>
            </div>
          </div>
        }
        right={<PainelLateral sim={sim} console={real?.console} />}
      />
      <ControlesView sim={sim} acaoReal={real?.acao} />
    </div>
  )
}
