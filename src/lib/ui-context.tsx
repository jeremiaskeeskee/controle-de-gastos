import { createContext, useContext } from 'react'
import type { PageId } from './types'

export interface UI {
  page: PageId
  go: (p: PageId, opts?: { category?: string | null; account?: string | null }) => void
  month: string
  setMonth: (m: string) => void
  /** filtro de categoria vindo da sidebar */
  categoryFilter: string | null
  setCategoryFilter: (id: string | null) => void
  /** filtro de conta vindo da página Contas */
  accountFilter: string | null
  openTx: (id: string | null) => void
  quickAdd: (preset?: QuickPreset) => void
}

export interface QuickPreset {
  type?: 'expense' | 'income'
  categoryId?: string
  accountId?: string
  repeat?: 'none' | 'monthly' | 'installments'
}

export const UICtx = createContext<UI | null>(null)

export function useUI() {
  const u = useContext(UICtx)
  if (!u) throw new Error('useUI fora do provider')
  return u
}
