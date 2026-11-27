import { VERSOES } from '@/modules/engine'
import type { SimulacaoStore } from '@/modules/simulacao/store'
import { BufferView } from './BufferView'
import { MesaView } from './MesaView'
import { RecursoView } from './RecursoView'

export function VisualProblema({ sim }: { sim: SimulacaoStore }) {
  switch (VERSOES[sim.getState().versao].problema) {
    case 'filosofos': return <MesaView sim={sim} />
    case 'produtorConsumidor': return <BufferView sim={sim} />
    case 'leitoresEscritores': return <RecursoView sim={sim} />
  }
}
