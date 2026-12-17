import type { Category, Transaction, TxType } from './types'
import { normalize } from './quickParse'
import { daysInMonth, monthOf } from './format'

export const inMonth = (txs: Transaction[], month: string) => txs.filter((t) => monthOf(t.date) === month)

/** É uma movimentação de meta (guardar ou retirar dinheiro), e não um gasto ou uma receita de verdade */
export const isGoalMove = (t: Pick<Transaction, 'goalId'>) => !!t.goalId

/**
 * Somas de um conjunto de lançamentos.
 * Guardar dinheiro numa meta não é gasto, e retirar não é receita: isso vai para `saved`
 * (o que foi guardado menos o que foi retirado). O dinheiro guardado também não está livre,
 * então o saldo é o que entrou, menos o que foi gasto, menos o que foi guardado.
 */
export function totals(txs: Transaction[]) {
  let income = 0
  let expense = 0
  let saved = 0
  let pending = 0
  for (const t of txs) {
    if (isGoalMove(t)) saved += t.type === 'expense' ? t.amount : -t.amount
    else if (t.type === 'income') income += t.amount
    else expense += t.amount
    if (!t.paid && t.type === 'expense' && !isGoalMove(t)) pending += t.amount
  }
  const r = (n: number) => Math.round(n * 100) / 100
  return { income: r(income), expense: r(expense), saved: r(saved), balance: r(income - expense - saved), pending: r(pending) }
}

export function byCategory(txs: Transaction[], cats: Category[], type: 'expense' | 'income' = 'expense') {
  const map = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== type || isGoalMove(t)) continue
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

/**
 * Em que dia registrar um guardar/retirar de meta feito olhando um certo mês:
 * no mês atual é hoje; num mês futuro, o dia 1º; num mês passado, o último dia.
 */
export function goalMoveDate(month: string, todayISO: string): string {
  const atual = todayISO.slice(0, 7)
  if (month === atual) return todayISO
  if (month > atual) return `${month}-01`
  return `${month}-${String(daysInMonth(month)).padStart(2, '0')}`
}

/** Quanto ainda está livre num mês para guardar em metas: o saldo livre do mês, nunca negativo */
export const freeToSave = (txs: Transaction[], month: string) => Math.max(0, totals(inMonth(txs, month)).balance)
