import type { AppState, Recurring, Transaction } from './types'
import { daysInMonth, monthOf, shiftMonth } from './format'
import { isCard } from './cards'

/** Data da regra num mês (dia 31 vira o último dia de meses curtos) */
export const recurringDate = (r: Pick<Recurring, 'day'>, month: string) => `${month}-${String(Math.min(r.day, daysInMonth(month))).padStart(2, '0')}`

/**
 * Gera os lançamentos das transações fixas que ainda não existem, do início de cada regra até `untilMonth`.
 * Função pura: recebe o estado e devolve um novo (ou o mesmo, se nada mudou).
 */
export function materializeRecurring(state: AppState, untilMonth: string, todayISO: string, makeId: () => string): AppState {
  const existing = new Set(state.transactions.filter((t) => t.recurringId).map((t) => `${t.recurringId}|${monthOf(t.date)}`))
  const created: Transaction[] = []
  // Compras no cartão de crédito só ficam pagas quando a fatura é paga
  const cards = new Set(state.accounts.filter(isCard).map((a) => a.id))

  for (const r of state.recurring) {
    if (!r.active) continue
    const last = r.end && r.end < untilMonth ? r.end : untilMonth
    for (let m = r.start; m <= last; m = shiftMonth(m, 1)) {
      if (existing.has(`${r.id}|${m}`) || r.skipped.includes(m)) continue
      const date = recurringDate(r, m)
      created.push({
        id: makeId(),
        description: r.description,
        amount: r.amount,
        type: r.type,
        categoryId: r.categoryId,
        date,
        method: r.method,
        paid: date <= todayISO && !(r.accountId && cards.has(r.accountId)),
        notes: '',
        createdAt: Date.now(),
        accountId: r.accountId,
        recurringId: r.id,
      })
    }
  }
  return created.length ? { ...state, transactions: [...created, ...state.transactions] } : state
}

/**
 * Divide uma compra parcelada em N lançamentos mensais.
 * Os centavos que sobram da divisão ficam na primeira parcela, para a soma bater exatamente.
 */
export function splitInstallments(base: Omit<Transaction, 'id' | 'installment' | 'description' | 'amount' | 'date' | 'paid'>, opts: { description: string; total: number; count: number; firstDate: string; todayISO: string; group: string; makeId: () => string }): Transaction[] {
  const cents = Math.round(opts.total * 100)
  const each = Math.floor(cents / opts.count)
  const remainder = cents - each * opts.count
  const day = Number(opts.firstDate.slice(8, 10))
  const firstMonth = monthOf(opts.firstDate)

  return Array.from({ length: opts.count }, (_, i) => {
    const month = shiftMonth(firstMonth, i)
    const date = recurringDate({ day }, month)
    return {
      ...base,
      id: opts.makeId(),
      description: `${opts.description} (${i + 1}/${opts.count})`,
      amount: (each + (i === 0 ? remainder : 0)) / 100,
      date,
      paid: date <= opts.todayISO,
      installment: { group: opts.group, n: i + 1, total: opts.count },
    }
  })
}
