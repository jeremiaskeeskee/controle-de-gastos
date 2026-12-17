import type { Account, AppState, Category, Goal, Recurring, Settings, Transaction } from './types'
import { monthOf } from './format'
import { materializeRecurring } from './recurring'

/* Reducer puro do app: toda mudança de dados passa por aqui (e é testada em reducer.test.ts) */

export const GOAL_SAVE_CAT: Category = { id: 'c-metas', name: 'Metas', emoji: '🌱', color: 'green', type: 'expense', budget: 0 }
export const GOAL_WITHDRAW_CAT: Category = { id: 'c-metas-resgate', name: 'Resgate de metas', emoji: '🌱', color: 'green', type: 'income', budget: 0 }

export type Action =
  | { type: 'tx/add'; tx: Transaction }
  | { type: 'tx/addMany'; txs: Transaction[] }
  | { type: 'tx/update'; id: string; patch: Partial<Transaction> }
  | { type: 'tx/delete'; id: string }
  | { type: 'tx/restore'; tx: Transaction }
  | { type: 'tx/duplicate'; id: string; newId: string }
  | { type: 'tx/pay'; ids: string[]; paid: boolean; paidFrom: string | null }
  | { type: 'cat/add'; cat: Category }
  | { type: 'cat/update'; id: string; patch: Partial<Category> }
  | { type: 'cat/delete'; id: string }
  | { type: 'goal/add'; goal: Goal }
  | { type: 'goal/update'; id: string; patch: Partial<Goal> }
  | { type: 'goal/delete'; id: string }
  | { type: 'goal/move'; goalId: string; amount: number; kind: 'save' | 'withdraw'; txId: string; date: string }
  | { type: 'rec/add'; rule: Recurring; untilMonth: string; today: string; makeId: () => string }
  | { type: 'rec/update'; id: string; patch: Partial<Recurring>; fromMonth: string }
  | { type: 'rec/delete'; id: string; removeFrom: string | null }
  | { type: 'rec/materialize'; untilMonth: string; today: string; makeId: () => string }
  | { type: 'acc/add'; account: Account }
  | { type: 'acc/update'; id: string; patch: Partial<Account> }
  | { type: 'acc/delete'; id: string }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'replace'; state: AppState }

const round2 = (n: number) => Math.round(n * 100) / 100
/** Efeito de uma movimentação no saldo da meta: guardar soma, retirar subtrai */
export const goalEffect = (t: Pick<Transaction, 'type' | 'amount'>) => (t.type === 'expense' ? t.amount : -t.amount)

function adjustGoal(goals: Goal[], goalId: string | null | undefined, delta: number): Goal[] {
  if (!goalId || !delta) return goals
  return goals.map((g) => (g.id === goalId ? { ...g, saved: Math.max(0, round2(g.saved + delta)) } : g))
}

const ensureCat = (cats: Category[], cat: Category) => (cats.some((c) => c.id === cat.id) ? cats : [...cats, cat])

export function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'tx/add':
      return { ...s, transactions: [a.tx, ...s.transactions] }
    case 'tx/addMany':
      return { ...s, transactions: [...a.txs, ...s.transactions] }
    case 'tx/pay': {
      // Pagar (ou desfazer o pagamento de) várias transações de uma vez, como uma fatura do cartão
      const ids = new Set(a.ids)
      return { ...s, transactions: s.transactions.map((t) => (ids.has(t.id) ? { ...t, paid: a.paid, paidFrom: a.paid ? a.paidFrom : null } : t)) }
    }
    case 'tx/update': {
      const old = s.transactions.find((t) => t.id === a.id)
      if (!old) return s
      const next = { ...old, ...a.patch }
      // Editar valor/tipo de uma movimentação de meta mantém o saldo da meta coerente
      const goals = old.goalId ? adjustGoal(s.goals, old.goalId, goalEffect(next) - goalEffect(old)) : s.goals
      return { ...s, goals, transactions: s.transactions.map((t) => (t.id === a.id ? next : t)) }
    }
    case 'tx/delete': {
      const old = s.transactions.find((t) => t.id === a.id)
      if (!old) return s
      const goals = old.goalId ? adjustGoal(s.goals, old.goalId, -goalEffect(old)) : s.goals
      // Apagar o lançamento de uma fixa: esse mês não deve ser recriado
      const recurring = old.recurringId
        ? s.recurring.map((r) => (r.id === old.recurringId && !r.skipped.includes(monthOf(old.date)) ? { ...r, skipped: [...r.skipped, monthOf(old.date)] } : r))
        : s.recurring
      return { ...s, goals, recurring, transactions: s.transactions.filter((t) => t.id !== a.id) }
    }
    case 'tx/restore': {
      if (s.transactions.some((t) => t.id === a.tx.id)) return s
      const goals = a.tx.goalId && s.goals.some((g) => g.id === a.tx.goalId) ? adjustGoal(s.goals, a.tx.goalId, goalEffect(a.tx)) : s.goals
      const month = monthOf(a.tx.date)
      const recurring = a.tx.recurringId ? s.recurring.map((r) => (r.id === a.tx.recurringId ? { ...r, skipped: r.skipped.filter((m) => m !== month) } : r)) : s.recurring
      return { ...s, goals, recurring, transactions: [a.tx, ...s.transactions] }
    }
    case 'tx/duplicate': {
      const src = s.transactions.find((t) => t.id === a.id)
      if (!src) return s
      // A cópia é independente: não conta na meta, não pertence à fixa nem ao parcelamento
      const copy: Transaction = { ...src, id: a.newId, createdAt: Date.now(), description: src.description + ' (cópia)', goalId: null, recurringId: null, installment: null }
      return { ...s, transactions: [copy, ...s.transactions] }
    }

    case 'cat/add':
      return { ...s, categories: [...s.categories, a.cat] }
    case 'cat/update':
      return { ...s, categories: s.categories.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) }
    case 'cat/delete':
      return {
        ...s,
        categories: s.categories.filter((c) => c.id !== a.id),
        transactions: s.transactions.map((t) => (t.categoryId === a.id ? { ...t, categoryId: null } : t)),
        recurring: s.recurring.map((r) => (r.categoryId === a.id ? { ...r, categoryId: null } : r)),
      }

    case 'goal/add':
      return { ...s, goals: [...s.goals, a.goal] }
    case 'goal/update':
      return { ...s, goals: s.goals.map((g) => (g.id === a.id ? { ...g, ...a.patch } : g)) }
    case 'goal/delete':
      // As movimentações continuam no histórico, só perdem o vínculo
      return { ...s, goals: s.goals.filter((g) => g.id !== a.id), transactions: s.transactions.map((t) => (t.goalId === a.id ? { ...t, goalId: null } : t)) }
    case 'goal/move': {
      const goal = s.goals.find((g) => g.id === a.goalId)
      if (!goal || a.amount <= 0) return s
      const save = a.kind === 'save'
      const amount = save ? a.amount : Math.min(a.amount, goal.saved)
      if (amount <= 0) return s
      const cat = save ? GOAL_SAVE_CAT : GOAL_WITHDRAW_CAT
      const tx: Transaction = {
        id: a.txId,
        description: `${save ? 'Guardado' : 'Retirado'}: ${goal.name}`,
        amount,
        type: save ? 'expense' : 'income',
        categoryId: cat.id,
        date: a.date,
        method: 'Transferência',
        paid: true,
        notes: '',
        createdAt: Date.now(),
        goalId: goal.id,
        // Sai da primeira conta que não é cartão de crédito (dinheiro guardado não vai para fatura)
        accountId: (s.accounts.find((ac) => !(ac.closingDay && ac.dueDay)) ?? s.accounts[0])?.id ?? null,
      }
      return { ...s, categories: ensureCat(s.categories, cat), transactions: [tx, ...s.transactions], goals: adjustGoal(s.goals, goal.id, goalEffect(tx)) }
    }

    case 'rec/add':
      return materializeRecurring({ ...s, recurring: [...s.recurring, a.rule] }, a.untilMonth, a.today, a.makeId)
    case 'rec/update': {
      const rule = s.recurring.find((r) => r.id === a.id)
      if (!rule) return s
      const next = { ...rule, ...a.patch }
      // Mudanças valem para os lançamentos ainda não pagos a partir de `fromMonth`; o passado fica como está
      // Se ganhou uma data de fim, os lançamentos depois dela (deste mês em diante) deixam de existir
      const afterEnd = (t: Transaction) => t.recurringId === a.id && next.end !== null && monthOf(t.date) > next.end && monthOf(t.date) >= a.fromMonth
      const transactions = s.transactions
        .filter((t) => !afterEnd(t))
        .map((t) =>
          t.recurringId === a.id && !t.paid && monthOf(t.date) >= a.fromMonth
            ? { ...t, description: next.description, amount: next.amount, categoryId: next.categoryId, method: next.method, accountId: next.accountId, type: next.type }
            : t,
        )
      return { ...s, transactions, recurring: s.recurring.map((r) => (r.id === a.id ? next : r)) }
    }
    case 'rec/delete': {
      // Remove a regra; lançamentos a partir de `removeFrom` (não pagos) somem, os demais ficam como avulsos
      const transactions = s.transactions
        .filter((t) => !(t.recurringId === a.id && a.removeFrom && !t.paid && monthOf(t.date) >= a.removeFrom))
        .map((t) => (t.recurringId === a.id ? { ...t, recurringId: null } : t))
      return { ...s, transactions, recurring: s.recurring.filter((r) => r.id !== a.id) }
    }
    case 'rec/materialize':
      return materializeRecurring(s, a.untilMonth, a.today, a.makeId)

    case 'acc/add':
      return { ...s, accounts: [...s.accounts, a.account] }
    case 'acc/update':
      return { ...s, accounts: s.accounts.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) }
    case 'acc/delete':
      return {
        ...s,
        accounts: s.accounts.filter((x) => x.id !== a.id),
        transactions: s.transactions.map((t) => (t.accountId === a.id || t.paidFrom === a.id ? { ...t, accountId: t.accountId === a.id ? null : t.accountId, paidFrom: t.paidFrom === a.id ? null : t.paidFrom } : t)),
        recurring: s.recurring.map((r) => (r.accountId === a.id ? { ...r, accountId: null } : r)),
      }

    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.patch } }
    case 'replace':
      return a.state
  }
}
