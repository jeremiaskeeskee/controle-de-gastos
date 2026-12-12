import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { AppState, Category, Goal, Settings, Transaction } from './types'
import { sampleState } from './seed'
import { today, uid } from './format'

const KEY = 'caderno:v1'

type Action =
  | { type: 'tx/add'; tx: Transaction }
  | { type: 'tx/update'; id: string; patch: Partial<Transaction> }
  | { type: 'tx/delete'; id: string }
  | { type: 'tx/duplicate'; id: string; newId: string }
  | { type: 'cat/add'; cat: Category }
  | { type: 'cat/update'; id: string; patch: Partial<Category> }
  | { type: 'cat/delete'; id: string }
  | { type: 'goal/add'; goal: Goal }
  | { type: 'goal/update'; id: string; patch: Partial<Goal> }
  | { type: 'goal/delete'; id: string }
  | { type: 'goal/move'; goalId: string; amount: number; kind: 'save' | 'withdraw'; txId: string; date: string }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'replace'; state: AppState }

export const GOAL_SAVE_CAT: Category = { id: 'c-metas', name: 'Metas', emoji: '🌱', color: 'green', type: 'expense', budget: 0 }
export const GOAL_WITHDRAW_CAT: Category = { id: 'c-metas-resgate', name: 'Resgate de metas', emoji: '🌱', color: 'green', type: 'income', budget: 0 }

const round2 = (n: number) => Math.round(n * 100) / 100
/** Efeito de uma movimentação no saldo da meta: guardar soma, retirar subtrai */
const goalEffect = (t: Pick<Transaction, 'type' | 'amount'>) => (t.type === 'expense' ? t.amount : -t.amount)

function adjustGoal(goals: Goal[], goalId: string | null | undefined, delta: number): Goal[] {
  if (!goalId || !delta) return goals
  return goals.map((g) => (g.id === goalId ? { ...g, saved: Math.max(0, round2(g.saved + delta)) } : g))
}

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'tx/add':
      return { ...s, transactions: [a.tx, ...s.transactions] }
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
      const goals = old?.goalId ? adjustGoal(s.goals, old.goalId, -goalEffect(old)) : s.goals
      return { ...s, goals, transactions: s.transactions.filter((t) => t.id !== a.id) }
    }
    case 'tx/duplicate': {
      const src = s.transactions.find((t) => t.id === a.id)
      if (!src) return s
      return { ...s, transactions: [{ ...src, id: a.newId, createdAt: Date.now(), description: src.description + ' (cópia)', goalId: null }, ...s.transactions] }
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
      const categories = s.categories.some((c) => c.id === cat.id) ? s.categories : [...s.categories, cat]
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
      }
      return { ...s, categories, transactions: [tx, ...s.transactions], goals: adjustGoal(s.goals, goal.id, goalEffect(tx)) }
    }
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.patch } }
    case 'replace':
      return a.state
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (parsed.version === 1 && Array.isArray(parsed.transactions)) return parsed
    }
  } catch {
    /* estado corrompido: recomeça com o exemplo */
  }
  return sampleState()
}

export function isValidState(x: unknown): x is AppState {
  const s = x as AppState
  return !!s && s.version === 1 && Array.isArray(s.transactions) && Array.isArray(s.categories) && Array.isArray(s.goals) && !!s.settings
}

interface Store {
  state: AppState
  catById: Map<string, Category>
  addTx: (tx: Partial<Transaction>) => string
  updateTx: (id: string, patch: Partial<Transaction>) => void
  deleteTx: (id: string) => void
  duplicateTx: (id: string) => void
  addCat: (cat: Partial<Category>) => string
  updateCat: (id: string, patch: Partial<Category>) => void
  deleteCat: (id: string) => void
  addGoal: (goal: Partial<Goal>) => string
  updateGoal: (id: string, patch: Partial<Goal>) => void
  deleteGoal: (id: string) => void
  moveGoal: (goalId: string, amount: number, kind: 'save' | 'withdraw') => void
  setSettings: (patch: Partial<Settings>) => void
  replace: (state: AppState) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state))
  }, [state])

  // Tema
  const theme = state.settings.theme
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])

  const store = useMemo<Store>(() => {
    const catById = new Map(state.categories.map((c) => [c.id, c]))
    return {
      state,
      catById,
      addTx: (tx) => {
        const id = uid()
        dispatch({
          type: 'tx/add',
          tx: {
            id,
            description: '',
            amount: 0,
            type: 'expense',
            categoryId: null,
            date: today(),
            method: 'Pix',
            paid: true,
            notes: '',
            createdAt: Date.now(),
            ...tx,
          },
        })
        return id
      },
      updateTx: (id, patch) => dispatch({ type: 'tx/update', id, patch }),
      deleteTx: (id) => dispatch({ type: 'tx/delete', id }),
      duplicateTx: (id) => dispatch({ type: 'tx/duplicate', id, newId: uid() }),
      addCat: (cat) => {
        const id = uid()
        dispatch({ type: 'cat/add', cat: { id, name: 'Nova categoria', emoji: '🏷️', color: 'default', type: 'expense', budget: 0, ...cat } })
        return id
      },
      updateCat: (id, patch) => dispatch({ type: 'cat/update', id, patch }),
      deleteCat: (id) => dispatch({ type: 'cat/delete', id }),
      addGoal: (goal) => {
        const id = uid()
        dispatch({ type: 'goal/add', goal: { id, name: 'Nova meta', emoji: '🎯', color: 'blue', target: 1000, saved: 0, deadline: null, ...goal } })
        return id
      },
      updateGoal: (id, patch) => dispatch({ type: 'goal/update', id, patch }),
      deleteGoal: (id) => dispatch({ type: 'goal/delete', id }),
      moveGoal: (goalId, amount, kind) => dispatch({ type: 'goal/move', goalId, amount, kind, txId: uid(), date: today() }),
      setSettings: (patch) => dispatch({ type: 'settings', patch }),
      replace: (s) => dispatch({ type: 'replace', state: s }),
    }
  }, [state])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore fora do StoreProvider')
  return s
}
