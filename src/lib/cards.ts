import type { Account, Transaction } from './types'
import { daysInMonth, monthOf, shiftMonth } from './format'

/* Faturas do cartão de crédito, do jeito que os bancos brasileiros fazem:
   a compra entra na fatura que fecha no próximo "dia de fechamento" (inclusive),
   e essa fatura vence no "dia de vencimento" seguinte. */

export type Card = Account & { closingDay: number; dueDay: number }

export const isCard = (a: Account | undefined | null): a is Card => !!a && !!a.closingDay && !!a.dueDay

/** Dia do mês ajustado para meses curtos (dia 31 em fevereiro vira 28/29) */
const dayIn = (month: string, day: number) => `${month}-${String(Math.min(day, daysInMonth(month))).padStart(2, '0')}`

export interface InvoiceRef {
  /** Mês do vencimento, 'YYYY-MM': identifica a fatura ("fatura de janeiro") */
  key: string
  closeDate: string
  dueDate: string
}

/** Em qual fatura cai uma compra feita em `date` */
export function invoiceFor(card: Pick<Card, 'closingDay' | 'dueDay'>, date: string): InvoiceRef {
  const m = monthOf(date)
  const closeMonth = date <= dayIn(m, card.closingDay) ? m : shiftMonth(m, 1)
  // Vencimento depois do fechamento no mesmo mês; se o dia de vencimento é menor, vence no mês seguinte
  const dueMonth = card.dueDay > card.closingDay ? closeMonth : shiftMonth(closeMonth, 1)
  return { key: dueMonth, closeDate: dayIn(closeMonth, card.closingDay), dueDate: dayIn(dueMonth, card.dueDay) }
}

export interface Invoice extends InvoiceRef {
  total: number
  /** Quanto dessa fatura ainda não foi pago */
  unpaid: number
  txs: Transaction[]
  /** Todas as compras já marcadas como pagas */
  paid: boolean
  status: 'aberta' | 'fechada' | 'paga' | 'atrasada'
}

/** Agrupa as compras de um cartão em faturas, da mais antiga para a mais nova */
export function invoicesOf(card: Card, txs: Transaction[], todayISO: string): Invoice[] {
  const map = new Map<string, Invoice>()
  for (const t of txs) {
    if (t.accountId !== card.id || t.type !== 'expense') continue
    const ref = invoiceFor(card, t.date)
    const inv = map.get(ref.key) ?? { ...ref, total: 0, unpaid: 0, txs: [], paid: true, status: 'aberta' as const }
    inv.total = Math.round((inv.total + t.amount) * 100) / 100
    if (!t.paid) inv.unpaid = Math.round((inv.unpaid + t.amount) * 100) / 100
    inv.txs.push(t)
    if (!t.paid) inv.paid = false
    map.set(ref.key, inv)
  }
  return [...map.values()]
    .map((inv) => ({
      ...inv,
      status: inv.paid ? ('paga' as const) : inv.dueDate < todayISO ? ('atrasada' as const) : inv.closeDate < todayISO ? ('fechada' as const) : ('aberta' as const),
    }))
    .sort((a, b) => a.key.localeCompare(b.key))
}

/** A fatura que está recebendo compras hoje */
export const currentInvoice = (card: Card, txs: Transaction[], todayISO: string) => {
  const key = invoiceFor(card, todayISO).key
  return invoicesOf(card, txs, todayISO).find((i) => i.key === key) ?? null
}

/** A próxima fatura a pagar (fechada ou atrasada e ainda não paga) */
export const nextToPay = (card: Card, txs: Transaction[], todayISO: string) => invoicesOf(card, txs, todayISO).find((i) => i.status === 'fechada' || i.status === 'atrasada') ?? null
