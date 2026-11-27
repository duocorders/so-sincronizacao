import { VERSOES } from '@/modules/engine'
import type { ReproducaoStore } from '@/modules/reproducao/store'
import { BufferView } from './BufferView'
import { MesaView } from './MesaView'
import { RecursoView } from './RecursoView'

export function VisualProblema({ rep }: { rep: ReproducaoStore }) {
  switch (VERSOES[rep.getState().versao].problema) {
    case 'filosofos': return <MesaView rep={rep} />
    case 'produtorConsumidor': return <BufferView rep={rep} />
    case 'leitoresEscritores': return <RecursoView rep={rep} />
  }
}
