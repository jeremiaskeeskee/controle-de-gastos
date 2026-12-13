import type { MouseEvent } from 'react'
import type { TagColor } from './types'

/** Junta classes CSS ignorando as vazias */
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** Cor sólida (ponto/barra) de uma cor de etiqueta */
export const dotColor = (c: TagColor) => (c === 'default' ? 'var(--ink-3)' : `var(--tag-${c}-dot)`)

/** Abre o seletor nativo de data (inputs de data escondidos nem sempre abrem sozinhos ao clicar) */
export function openPicker(e: MouseEvent<HTMLInputElement>) {
  try {
    e.currentTarget.showPicker?.()
  } catch {
    /* navegador sem suporte: o clique normal no input continua funcionando */
  }
}
