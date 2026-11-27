import { useEffect, useRef } from 'react'

export interface HandlersAtalhos {
  alternarTocar: () => void
  avancar: () => void
  voltar: () => void
  rodarC?: () => void
}

function ehCampoDeTexto(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) return false
  return alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.isContentEditable
}

/** ← voltar, → avançar, espaço executar/pausar, Ctrl+Enter rodar C. Ignora quando o foco está num campo de texto. */
export function useAtalhos(handlers: HandlersAtalhos): void {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const h = ref.current
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        if (h.rodarC) {
          e.preventDefault()
          h.rodarC()
        }
        return
      }
      if (ehCampoDeTexto(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === ' ') {
        e.preventDefault()
        h.alternarTocar()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        h.avancar()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        h.voltar()
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])
}
