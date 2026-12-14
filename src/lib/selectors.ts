import type { Category, Transaction, TxType } from './types'
import { normalize } from './quickParse'
import { monthOf } from './format'

export const inMonth = (txs: Transaction[], month: string) => txs.filter((t) => monthOf(t.date) === month)

export function totals(txs: Transaction[]) {
  let income = 0
  let expense = 0
  let pending = 0
  for (const t of txs) {
    if (t.type === 'income') income += t.amount
    else expense += t.amount
    if (!t.paid && t.type === 'expense') pending += t.amount
  }
  return { income, expense, balance: income - expense, pending }
}

export function byCategory(txs: Transaction[], cats: Category[], type: 'expense' | 'income' = 'expense') {
  const map = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== type) continue
    const k = t.categoryId ?? '__none'
    map.set(k, (map.get(k) ?? 0) + t.amount)
  }
  const catById = new Map(cats.map((c) => [c.id, c]))
  return [...map.entries()]
    .map(([id, value]) => ({ id, value, cat: catById.get(id) ?? null }))
    .sort((a, b) => b.value - a.value)
}

/** "Mercado" → "Mercado 2" se já houver outra categoria do mesmo tipo com esse nome */
export function uniqueName(name: string, type: TxType, cats: Category[], exceptId?: string): string {
  const taken = new Set(cats.filter((c) => c.type === type && c.id !== exceptId).map((c) => normalize(c.name)))
  if (!taken.has(normalize(name))) return name
  let n = 2
  while (taken.has(normalize(`${name} ${n}`))) n++
  return `${name} ${n}`
}
