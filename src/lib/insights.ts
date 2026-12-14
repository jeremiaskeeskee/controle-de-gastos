import type { AppState, Settings, Transaction } from './types'
import { daysInMonth, monthOf, shiftMonth, toISODate } from './format'
import { invoicesOf, isCard } from './cards'
import { normalize } from './quickParse'

/* Cálculos que transformam os lançamentos em respostas práticas.
   Todas são funções puras (recebem o estado e a data de hoje), testadas em insights.test.ts. */

const round2 = (n: number) => Math.round(n * 100) / 100

/* ---------- 2. Quanto posso gastar hoje ---------- */

export interface SpendToday {
  /** Renda considerada no mês */
  income: number
  /** Despesas do mês antes de hoje */
  spentBefore: number
  /** Gasto de hoje */
  spentToday: number
  /** Despesas já agendadas para o resto do mês (contas fixas, parcelas…) */
  committed: number
  /** Dias que faltam, contando hoje */
  daysLeft: number
  /** Quanto dá para gastar por dia até o fim do mês */
  perDay: number
  /** Quanto ainda dá para gastar hoje (negativo = passou do ideal) */
  leftToday: number
  /** Sobra do mês se não gastar mais nada além do agendado */
  monthLeft: number
}

/**
 * Renda do mês − o que já foi gasto − o que ainda vai vencer, dividido pelos dias que faltam.
 * A renda é a maior entre a informada nas Configurações e as receitas lançadas no mês.
 * Devolve null quando não há renda nenhuma para calcular.
 */
export function spendToday(state: AppState, todayISO: string): SpendToday | null {
  const month = monthOf(todayISO)
  let incomeTx = 0
  let spentBefore = 0
  let spentToday = 0
  let committed = 0
  for (const t of state.transactions) {
    if (monthOf(t.date) !== month) continue
    if (t.type === 'income') incomeTx += t.amount
    else if (t.date < todayISO) spentBefore += t.amount
    else if (t.date === todayISO) spentToday += t.amount
    else committed += t.amount
  }
  const income = Math.max(incomeTx, state.settings.income)
  if (income <= 0) return null
  const daysLeft = daysInMonth(month) - Number(todayISO.slice(8, 10)) + 1
  const base = income - spentBefore - committed
  const perDay = Math.max(0, base) / daysLeft
  return {
    income: round2(income),
    spentBefore: round2(spentBefore),
    spentToday: round2(spentToday),
    committed: round2(committed),
    daysLeft,
    perDay: round2(perDay),
    leftToday: round2(perDay - spentToday),
    monthLeft: round2(base - spentToday),
  }
}

/* ---------- 4. Preço em horas de trabalho ---------- */

/** Quanto vale uma hora de trabalho (null se a renda não foi informada) */
export const hourValue = (s: Pick<Settings, 'income' | 'workHours'>) => (s.income > 0 && s.workHours > 0 ? s.income / s.workHours : null)

/** "45 min", "3h20", "2 dias e 3h" (dias de 8 horas) */
export function formatWorkTime(hours: number): string {
  const totalMin = Math.max(1, Math.round(hours * 60))
  if (totalMin < 60) return `${totalMin} min`
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h < 16) return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
  const days = Math.floor(h / 8)
  const restH = h % 8
  return `${days} dias${restH ? ` e ${restH}h` : ''}`
}

/** Texto pronto, ou null quando não deve aparecer */
export function workTime(amount: number, s: Pick<Settings, 'income' | 'workHours' | 'showWorkHours'>): string | null {
  const v = hourValue(s)
  if (!s.showWorkHours || !v || amount <= 0) return null
  return formatWorkTime(amount / v)
}

/* ---------- 6. Raio-X das assinaturas e contas fixas ---------- */

export interface Subscription {
  key: string
  name: string
  monthly: number
  yearly: number
  categoryId: string | null
  /** 'fixa' = cadastrada em Contas fixas; 'detectada' = repetida nos lançamentos */
  source: 'fixa' | 'detectada'
  months: number
}

/**
 * Junta as contas fixas ativas com cobranças que se repetem todo mês nos lançamentos
 * (mesma descrição, valor parecido, em pelo menos 3 dos últimos 6 meses).
 */
export function subscriptions(state: AppState, todayISO: string): Subscription[] {
  const out: Subscription[] = []
  const ruleNames = new Set<string>()
  for (const r of state.recurring) {
    if (!r.active || r.type !== 'expense') continue
    ruleNames.add(normalize(r.description))
    out.push({ key: `r-${r.id}`, name: r.description || 'Sem nome', monthly: r.amount, yearly: round2(r.amount * 12), categoryId: r.categoryId, source: 'fixa', months: 0 })
  }

  const thisMonth = monthOf(todayISO)
  const window = new Set(Array.from({ length: 6 }, (_, i) => shiftMonth(thisMonth, -i)))
  const groups = new Map<string, Transaction[]>()
  for (const t of state.transactions) {
    if (t.type !== 'expense' || t.recurringId || t.installment || t.goalId || !window.has(monthOf(t.date))) continue
    const k = normalize(t.description)
    if (!k || ruleNames.has(k)) continue
    groups.set(k, [...(groups.get(k) ?? []), t])
  }
  for (const [k, txs] of groups) {
    const months = new Set(txs.map((t) => monthOf(t.date)))
    // Assinatura = uma cobrança por mês, com valor estável
    if (months.size < 3 || txs.length > months.size + 1) continue
    const amounts = txs.map((t) => t.amount).sort((a, b) => a - b)
    if (amounts[amounts.length - 1] > amounts[0] * 1.15) continue
    const monthly = amounts[Math.floor(amounts.length / 2)]
    const latest = [...txs].sort((a, b) => b.date.localeCompare(a.date))[0]
    out.push({ key: `d-${k}`, name: latest.description, monthly, yearly: round2(monthly * 12), categoryId: latest.categoryId, source: 'detectada', months: months.size })
  }
  return out.sort((a, b) => b.monthly - a.monthly)
}

/* ---------- 5. Simulador "e se…" das metas ---------- */

/**
 * Média mensal de gasto de uma categoria nos últimos meses completos.
 * `variableOnly`: ignora contas fixas, parcelas e metas (o que dá para cortar no dia a dia).
 */
export function categoryMonthlyAverage(txs: Transaction[], categoryId: string, todayISO: string, months = 3, variableOnly = false): number {
  const thisMonth = monthOf(todayISO)
  const window = new Set(Array.from({ length: months }, (_, i) => shiftMonth(thisMonth, -(i + 1))))
  const total = txs
    .filter((t) => t.type === 'expense' && t.categoryId === categoryId && window.has(monthOf(t.date)) && !(variableOnly && (t.recurringId || t.installment || t.goalId)))
    .reduce((s, t) => s + t.amount, 0)
  return round2(total / months)
}

/** Quanto, em média, a pessoa guardou por mês nesta meta (últimos 3 meses, incluindo o atual) */
export function goalMonthlyPace(txs: Transaction[], goalId: string, todayISO: string): number {
  const thisMonth = monthOf(todayISO)
  const window = new Set([thisMonth, shiftMonth(thisMonth, -1), shiftMonth(thisMonth, -2)])
  const net = txs.filter((t) => t.goalId === goalId && window.has(monthOf(t.date))).reduce((s, t) => s + (t.type === 'expense' ? t.amount : -t.amount), 0)
  return Math.max(0, round2(net / 3))
}

/** Em quantos meses a meta é alcançada guardando `perMonth` (null = nunca) */
export function monthsToGoal(remaining: number, perMonth: number): number | null {
  if (remaining <= 0) return 0
  if (perMonth <= 0) return null
  return Math.ceil(remaining / perMonth - 1e-9)
}

/* ---------- 8. Lembretes de contas a vencer ---------- */

export interface Bill {
  key: string
  title: string
  amount: number
  date: string
  /** Dias até vencer: negativo = atrasada, 0 = hoje */
  days: number
  kind: 'tx' | 'invoice'
  /** Transação (kind 'tx') ou cartão (kind 'invoice') */
  refId: string
  invoiceKey?: string
}

const daysBetween = (from: string, to: string) => {
  const [y1, m1, d1] = from.split('-').map(Number)
  const [y2, m2, d2] = to.split('-').map(Number)
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86400000)
}

/**
 * Despesas não pagas que vencem nos próximos `ahead` dias (ou já venceram, até 60 dias atrás)
 * e faturas de cartão fechadas ainda não pagas.
 */
export function upcomingBills(state: AppState, todayISO: string, ahead = 3): Bill[] {
  const [y, m, d] = todayISO.split('-').map(Number)
  const limit = toISODate(new Date(y, m - 1, d + ahead))
  const oldest = toISODate(new Date(y, m - 1, d - 60))
  const cards = state.accounts.filter(isCard)
  const cardIds = new Set(cards.map((c) => c.id))
  const bills: Bill[] = []

  for (const t of state.transactions) {
    if (t.type !== 'expense' || t.paid || t.date > limit || t.date < oldest) continue
    if (t.accountId && cardIds.has(t.accountId)) continue // compras no cartão entram pela fatura
    bills.push({ key: `t-${t.id}`, title: t.description || 'Sem título', amount: t.amount, date: t.date, days: daysBetween(todayISO, t.date), kind: 'tx', refId: t.id })
  }
  for (const card of cards) {
    for (const inv of invoicesOf(card, state.transactions, todayISO)) {
      if (inv.paid || inv.dueDate > limit || inv.closeDate >= todayISO) continue
      bills.push({ key: `i-${card.id}-${inv.key}`, title: `Fatura ${card.name}`, amount: inv.unpaid, date: inv.dueDate, days: daysBetween(todayISO, inv.dueDate), kind: 'invoice', refId: card.id, invoiceKey: inv.key })
    }
  }
  return bills.sort((a, b) => a.date.localeCompare(b.date))
}

/** "Venceu há 2 dias" · "Vence hoje" · "Vence amanhã" · "Vence em 3 dias" */
export const dueLabel = (days: number) =>
  days < -1 ? `Venceu há ${-days} dias` : days === -1 ? 'Venceu ontem' : days === 0 ? 'Vence hoje' : days === 1 ? 'Vence amanhã' : `Vence em ${days} dias`
