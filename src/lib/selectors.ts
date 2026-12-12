import type { Category, Transaction } from './types'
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
