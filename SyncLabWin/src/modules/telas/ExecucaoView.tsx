import { useStore } from 'zustand'
import { VERSOES } from '@/modules/engine'
import type { ExecutorStore } from '@/modules/execucao-real/store'
import { useTocar } from '@/modules/reproducao/store'
import { Splitter } from '@/shared/ui/Splitter'
import { AvisoExecucaoReal } from './AvisoExecucaoReal'
import { Banner } from './Banner'
import { ConsoleC } from './ConsoleC'
import { ControlesView, alternarTocar } from './ControlesView'
import { ExplicacaoCard } from './ExplicacaoCard'
import { PainelLateral } from './PainelLateral'
import { VisualProblema } from './problemas/VisualProblema'
import { useAtalhos } from './useAtalhos'
import s from './telas.module.css'

/** Tela de execução (tradução de `ExecucaoView`): roda o programa C e reproduz o que as threads fizeram. */
export function ExecucaoView({ exec }: { exec: ExecutorStore }) {
  const rep = exec.getState().rep
  const rodando = useStore(exec, (st) => st.rodando)
  const execucoes = useStore(exec, (st) => st.execucoes)
  // Como no Swift, os controles de navegação (e seus atalhos) só valem depois que o programa terminou.
  const navegavel = !rodando && execucoes > 0
  useTocar(rep)
  useAtalhos({
    alternarTocar: () => { if (navegavel) alternarTocar(rep) },
    avancar: () => { if (navegavel) rep.getState().avancar() },
    voltar: () => { if (navegavel) rep.getState().voltar() },
    rodarC: () => { if (!exec.getState().rodando) exec.getState().rodar() },
  })
  const versao = exec.getState().versao

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Banner rep={rep} />
      <Splitter
        left={
          <div className={s.rolagem}>
            <div className={s.coluna}>
              <ExplicacaoCard versao={versao} />
              <div className={s.areaCentral} data-problema={VERSOES[versao].problema}>
                <VisualProblema rep={rep} />
                <AvisoExecucaoReal exec={exec} />
              </div>
            </div>
          </div>
        }
        right={<PainelLateral rep={rep} console={<ConsoleC exec={exec} />} />}
      />
      <ControlesView rep={rep} exec={exec} navegavel={navegavel} />
    </div>
  )
}
