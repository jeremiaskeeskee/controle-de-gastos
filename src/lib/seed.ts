import type { Account, AppState, Category, Goal, Method, Recurring, Settings, Transaction } from './types'
import { currentMonth, daysInMonth, shiftMonth, today, uid } from './format'
import { materializeRecurring, splitInstallments } from './recurring'
import { invoiceFor } from './cards'

export const defaultCategories = (): Category[] => [
  { id: 'c-moradia', name: 'Moradia', emoji: '🏠', color: 'brown', type: 'expense', budget: 1800 },
  { id: 'c-mercado', name: 'Mercado', emoji: '🛒', color: 'green', type: 'expense', budget: 900 },
  { id: 'c-restaurantes', name: 'Restaurantes', emoji: '🍜', color: 'orange', type: 'expense', budget: 450 },
  { id: 'c-transporte', name: 'Transporte', emoji: '🚗', color: 'blue', type: 'expense', budget: 400 },
  { id: 'c-saude', name: 'Saúde', emoji: '💊', color: 'red', type: 'expense', budget: 250 },
  { id: 'c-lazer', name: 'Lazer', emoji: '🎬', color: 'purple', type: 'expense', budget: 300 },
  { id: 'c-assinaturas', name: 'Assinaturas', emoji: '📺', color: 'pink', type: 'expense', budget: 120 },
  { id: 'c-educacao', name: 'Educação', emoji: '📚', color: 'yellow', type: 'expense', budget: 200 },
  { id: 'c-outros', name: 'Outros', emoji: '📦', color: 'gray', type: 'expense', budget: 0 },
  { id: 'c-salario', name: 'Salário', emoji: '💼', color: 'green', type: 'income', budget: 0 },
  { id: 'c-freela', name: 'Freelas', emoji: '💻', color: 'blue', type: 'income', budget: 0 },
  { id: 'c-rendimentos', name: 'Rendimentos', emoji: '📈', color: 'purple', type: 'income', budget: 0 },
]

export const defaultAccounts = (): Account[] => [
  { id: 'a-principal', name: 'Conta principal', emoji: '🏦', color: 'blue', initial: 0 },
  { id: 'a-carteira', name: 'Carteira', emoji: '👛', color: 'yellow', initial: 0 },
]

export const defaultSettings = (): Settings => ({ theme: 'system', name: '', sidebarOpen: true, demo: false, income: 0, workHours: 176, showWorkHours: true, reminders: false })

/** Gerador pseudo-aleatório determinístico para os dados de exemplo */
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

type Template = { d: string; c: string; min: number; max: number; m: Method; per: number }

const fixed: { d: string; c: string; v: number; day: number; m: Method; type?: 'income' }[] = [
  { d: 'Salário', c: 'c-salario', v: 6200, day: 5, m: 'Transferência', type: 'income' },
  { d: 'Aluguel', c: 'c-moradia', v: 1450, day: 6, m: 'Pix' },
  { d: 'Conta de luz', c: 'c-moradia', v: 168.4, day: 12, m: 'Boleto' },
  { d: 'Internet', c: 'c-moradia', v: 109.9, day: 15, m: 'Boleto' },
  { d: 'Spotify', c: 'c-assinaturas', v: 21.9, day: 8, m: 'Cartão de crédito' },
  { d: 'Netflix', c: 'c-assinaturas', v: 44.9, day: 18, m: 'Cartão de crédito' },
  { d: 'Academia', c: 'c-saude', v: 99.9, day: 10, m: 'Cartão de crédito' },
  { d: 'Curso de inglês', c: 'c-educacao', v: 189, day: 20, m: 'Boleto' },
  { d: 'Rendimento CDB', c: 'c-rendimentos', v: 86.35, day: 28, m: 'Transferência', type: 'income' },
]

const variable: Template[] = [
  { d: 'Supermercado', c: 'c-mercado', min: 90, max: 320, m: 'Cartão de débito', per: 4 },
  { d: 'Hortifruti', c: 'c-mercado', min: 25, max: 70, m: 'Pix', per: 3 },
  { d: 'Padaria', c: 'c-mercado', min: 12, max: 38, m: 'Dinheiro', per: 4 },
  { d: 'iFood', c: 'c-restaurantes', min: 38, max: 85, m: 'Cartão de crédito', per: 3 },
  { d: 'Almoço com amigos', c: 'c-restaurantes', min: 55, max: 130, m: 'Cartão de crédito', per: 1 },
  { d: 'Café', c: 'c-restaurantes', min: 9, max: 22, m: 'Dinheiro', per: 3 },
  { d: 'Uber', c: 'c-transporte', min: 14, max: 42, m: 'Cartão de crédito', per: 4 },
  { d: 'Combustível', c: 'c-transporte', min: 150, max: 230, m: 'Cartão de débito', per: 1 },
  { d: 'Farmácia', c: 'c-saude', min: 25, max: 110, m: 'Cartão de débito', per: 1 },
  { d: 'Cinema', c: 'c-lazer', min: 40, max: 80, m: 'Pix', per: 1 },
  { d: 'Show', c: 'c-lazer', min: 120, max: 220, m: 'Cartão de crédito', per: 0.4 },
  { d: 'Livro', c: 'c-educacao', min: 39, max: 89, m: 'Cartão de crédito', per: 0.5 },
  { d: 'Presente', c: 'c-outros', min: 60, max: 160, m: 'Pix', per: 0.5 },
]

/** Conta de cada forma de pagamento nos dados de exemplo */
const accountFor = (m: Method) => (m === 'Dinheiro' ? 'a-carteira' : m === 'Cartão de crédito' ? 'a-cartao' : 'a-principal')

export const sampleTransactions = (): Transaction[] => {
  const rand = rng(42)
  const now = today()
  const cur = currentMonth()
  const list: Transaction[] = []
  const push = (t: Omit<Transaction, 'id' | 'createdAt' | 'notes'> & { notes?: string }) =>
    list.push({ id: uid(), createdAt: Date.now() - list.length, notes: '', accountId: accountFor(t.method), ...t })

  for (let back = 3; back >= 0; back--) {
    const month = shiftMonth(cur, -back)
    const dim = daysInMonth(month)
    const date = (day: number) => `${month}-${String(Math.min(day, dim)).padStart(2, '0')}`

    if (back <= 2 && rand() > 0.3) {
      push({ description: 'Projeto freela', amount: Math.round(600 + rand() * 1400), type: 'income', categoryId: 'c-freela', date: date(Math.ceil(rand() * 26)), method: 'Pix', paid: true })
    }

    for (const v of variable) {
      const count = Math.floor(v.per + rand())
      for (let i = 0; i < count; i++) {
        const d = date(1 + Math.floor(rand() * dim))
        if (d > now) continue
        push({
          description: v.d,
          amount: Math.round((v.min + rand() * (v.max - v.min)) * 100) / 100,
          type: 'expense',
          categoryId: v.c,
          date: d,
          method: v.m,
          paid: true,
        })
      }
    }
  }
  return list.sort((a, b) => b.date.localeCompare(a.date))
}

export const sampleGoals = (): Goal[] => [
  { id: uid(), name: 'Reserva de emergência', emoji: '🛟', color: 'green', target: 20000, saved: 12400, deadline: `${shiftMonth(currentMonth(), 8)}-01` },
  { id: uid(), name: 'Viagem para o Chile', emoji: '🏔️', color: 'blue', target: 8000, saved: 3150, deadline: `${shiftMonth(currentMonth(), 5)}-15` },
  { id: uid(), name: 'Notebook novo', emoji: '💻', color: 'purple', target: 7500, saved: 6200, deadline: null },
]

/** Contas fixas do exemplo viram regras de verdade, começando 3 meses atrás */
const sampleRecurring = (): Recurring[] =>
  fixed.map((f) => ({
    id: uid(),
    description: f.d,
    amount: f.v,
    type: f.type ?? 'expense',
    categoryId: f.c,
    method: f.m,
    accountId: accountFor(f.m),
    day: f.day,
    start: shiftMonth(currentMonth(), -3),
    end: null,
    skipped: [],
    active: true,
  }))

export const sampleState = (): AppState => {
  const base: AppState = {
    version: 1,
    transactions: sampleTransactions(),
    categories: defaultCategories(),
    goals: sampleGoals(),
    recurring: sampleRecurring(),
    accounts: [
      { id: 'a-principal', name: 'Conta principal', emoji: '🏦', color: 'blue', initial: 3200 },
      { id: 'a-carteira', name: 'Carteira', emoji: '👛', color: 'yellow', initial: 900 },
      { id: 'a-cartao', name: 'Cartão de crédito', emoji: '💳', color: 'purple', initial: 0, closingDay: 3, dueDay: 10 },
    ],
    settings: { ...defaultSettings(), demo: true, income: 6200 },
  }
  // Uma compra parcelada de exemplo
  const fone = splitInstallments(
    { type: 'expense', categoryId: 'c-lazer', method: 'Cartão de crédito', notes: '', createdAt: Date.now(), accountId: 'a-cartao' },
    { description: 'Fone de ouvido', total: 899.7, count: 3, firstDate: `${shiftMonth(currentMonth(), -1)}-14`, todayISO: today(), group: uid(), makeId: uid },
  )
  const withInstallments = { ...base, transactions: [...fone, ...base.transactions] }
  const full = materializeRecurring(withInstallments, currentMonth(), today(), uid)
  // Faturas do cartão que já venceram estão pagas (pela conta principal); as outras ainda estão em aberto
  const card = { closingDay: 3, dueDay: 10 }
  return {
    ...full,
    transactions: full.transactions.map((t) => {
      if (t.accountId !== 'a-cartao') return t
      const due = invoiceFor(card, t.date).dueDate < today()
      return { ...t, paid: due, paidFrom: due ? 'a-principal' : null }
    }),
  }
}

export const emptyState = (keep?: Settings): AppState => ({
  version: 1,
  transactions: [],
  categories: defaultCategories(),
  goals: [],
  recurring: [],
  accounts: defaultAccounts(),
  settings: { ...(keep ?? defaultSettings()), demo: false },
})
