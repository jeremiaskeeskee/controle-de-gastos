import type { Account, AppState, Category, Goal, Recurring, Settings, TagColor, Transaction, TxType } from './types'
import { METHODS, TAG_COLORS } from './types'
import { defaultAccounts, defaultCategories } from './seed'
import { clampAmount } from './format'

/* Validação defensiva: tudo que vem do localStorage ou de um backup importado
   passa por aqui. Campos inválidos recebem um valor padrão; itens irrecuperáveis são descartados. */

type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown, fallback = '') => (typeof x === 'string' ? x : fallback)
const num = (x: unknown, fallback = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : fallback)
const money = (x: unknown) => clampAmount(num(x))
const bool = (x: unknown, fallback = false) => (typeof x === 'boolean' ? x : fallback)
const color = (x: unknown): TagColor => (TAG_COLORS.includes(x as TagColor) ? (x as TagColor) : 'default')
const txType = (x: unknown): TxType => (x === 'income' ? 'income' : 'expense')
const nullableId = (x: unknown) => (typeof x === 'string' && x ? x : null)
const isDate = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)
const isMonth = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}$/.test(x)
const list = <T>(x: unknown, fn: (o: Obj) => T | null): T[] => (Array.isArray(x) ? x.filter(isObj).map(fn).filter((v): v is T => v !== null) : [])

function category(o: Obj): Category | null {
  if (!str(o.id)) return null
  return { id: str(o.id), name: str(o.name, 'Sem nome'), emoji: str(o.emoji, '🏷️'), color: color(o.color), type: txType(o.type), budget: money(o.budget) }
}

function transaction(o: Obj): Transaction | null {
  if (!str(o.id) || !isDate(o.date)) return null
  const inst = isObj(o.installment) && str(o.installment.group) ? { group: str(o.installment.group), n: Math.max(1, num(o.installment.n, 1)), total: Math.max(1, num(o.installment.total, 1)) } : null
  return {
    id: str(o.id),
    description: str(o.description),
    amount: money(o.amount),
    type: txType(o.type),
    categoryId: nullableId(o.categoryId),
    date: o.date,
    method: METHODS.includes(o.method as never) ? (o.method as Transaction['method']) : 'Pix',
    paid: bool(o.paid, true),
    notes: str(o.notes),
    createdAt: num(o.createdAt, Date.now()),
    goalId: nullableId(o.goalId),
    accountId: nullableId(o.accountId),
    recurringId: nullableId(o.recurringId),
    installment: inst,
    paidFrom: nullableId(o.paidFrom),
  }
}

function goal(o: Obj): Goal | null {
  if (!str(o.id)) return null
  return { id: str(o.id), name: str(o.name, 'Meta'), emoji: str(o.emoji, '🎯'), color: color(o.color), target: money(o.target), saved: money(o.saved), deadline: isDate(o.deadline) ? o.deadline : null }
}

function recurring(o: Obj): Recurring | null {
  if (!str(o.id) || !isMonth(o.start)) return null
  return {
    id: str(o.id),
    description: str(o.description),
    amount: money(o.amount),
    type: txType(o.type),
    categoryId: nullableId(o.categoryId),
    method: METHODS.includes(o.method as never) ? (o.method as Recurring['method']) : 'Pix',
    accountId: nullableId(o.accountId),
    day: Math.min(31, Math.max(1, Math.round(num(o.day, 1)))),
    start: o.start,
    end: isMonth(o.end) ? o.end : null,
    skipped: Array.isArray(o.skipped) ? o.skipped.filter(isMonth) : [],
    active: bool(o.active, true),
  }
}

const day = (x: unknown) => (typeof x === 'number' && x >= 1 && x <= 31 ? Math.round(x) : null)

function account(o: Obj): Account | null {
  if (!str(o.id)) return null
  const closingDay = day(o.closingDay)
  const dueDay = day(o.dueDay)
  const card = closingDay !== null && dueDay !== null
  return { id: str(o.id), name: str(o.name, 'Conta'), emoji: str(o.emoji, '🏦'), color: color(o.color), initial: Math.round(num(o.initial) * 100) / 100, closingDay: card ? closingDay : null, dueDay: card ? dueDay : null, savedClosingDay: day(o.savedClosingDay), savedDueDay: day(o.savedDueDay) }
}

function settings(o: unknown): Settings {
  const s = isObj(o) ? o : {}
  const theme = s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system'
  return {
    theme,
    name: str(s.name),
    sidebarOpen: bool(s.sidebarOpen, true),
    demo: bool(s.demo),
    income: money(s.income),
    workHours: Math.min(744, Math.max(1, Math.round(num(s.workHours, 176)))),
    showWorkHours: bool(s.showWorkHours, true),
    reminders: bool(s.reminders),
  }
}

/** Devolve um estado válido, ou null se o conteúdo não parece um backup do Caderno */
export function sanitizeState(raw: unknown): AppState | null {
  if (!isObj(raw) || raw.version !== 1 || !Array.isArray(raw.transactions)) return null
  const categories = list(raw.categories, category)
  const legacy = !Array.isArray(raw.accounts)
  const accounts = legacy ? defaultAccounts() : list(raw.accounts, account)
  let transactions = list(raw.transactions, transaction)
  // Backups antigos não têm contas: cria as padrão e coloca o histórico na conta principal
  if (legacy) transactions = transactions.map((t) => ({ ...t, accountId: t.accountId ?? accounts[0].id }))
  return {
    version: 1,
    transactions,
    categories: categories.length ? categories : defaultCategories(),
    goals: list(raw.goals, goal),
    recurring: list(raw.recurring, recurring),
    accounts,
    settings: settings(raw.settings),
  }
}
