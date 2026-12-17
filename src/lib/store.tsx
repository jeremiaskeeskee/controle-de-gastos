import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import type { Account, AppState, Category, Goal, Recurring, Settings, Transaction } from './types'
import { normalize } from './quickParse'
import { uniqueName } from './selectors'
import { emptyState, sampleState } from './seed'
import { currentMonth, today, uid } from './format'
import { reducer } from './reducer'
import { materializeRecurring } from './recurring'

/** Tema guardado à parte, para a tela de login e o carregamento já abrirem com as cores certas */
export const THEME_KEY = 'caderno:tema'

interface Store {
  state: AppState
  catById: Map<string, Category>
  accById: Map<string, Account>
  /** true na primeira visita, até a pessoa escolher como começar */
  onboarding: boolean
  finishOnboarding: (mode: 'empty' | 'demo', name: string) => void
  addTx: (tx: Partial<Transaction>) => string
  addTxs: (txs: Transaction[]) => void
  updateTx: (id: string, patch: Partial<Transaction>) => void
  deleteTx: (id: string) => Transaction | undefined
  restoreTx: (tx: Transaction) => void
  duplicateTx: (id: string) => void
  /** Marca várias transações como pagas (ou não). `paidFrom`: conta que pagou a fatura do cartão */
  payTxs: (ids: string[], paid: boolean, paidFrom?: string | null) => void
  addCat: (cat: Partial<Category>) => string
  updateCat: (id: string, patch: Partial<Category>) => void
  deleteCat: (id: string) => void
  addGoal: (goal: Partial<Goal>) => string
  updateGoal: (id: string, patch: Partial<Goal>) => void
  deleteGoal: (id: string) => void
  moveGoal: (goalId: string, amount: number, kind: 'save' | 'withdraw', date?: string) => void
  addRecurring: (rule: Omit<Recurring, 'id' | 'skipped' | 'active'>) => string
  updateRecurring: (id: string, patch: Partial<Recurring>) => void
  deleteRecurring: (id: string, removeFuture: boolean) => void
  addAccount: (a: Partial<Account>) => string
  updateAccount: (id: string, patch: Partial<Account>) => void
  deleteAccount: (id: string) => void
  setSettings: (patch: Partial<Settings>) => void
  replace: (state: AppState) => void
}

const Ctx = createContext<Store | null>(null)

/**
 * Guarda o caderno em memória. Quem decide de onde vêm os dados e para onde vão é quem usa o provider:
 * `initial` (nuvem, cópia local ou exemplo) e `onChange` (salvar na nuvem; ausente no modo demonstração).
 */
export function StoreProvider({ initial, onboarding: startOnboarding = false, onChange, children }: { initial: AppState; onboarding?: boolean; onChange?: (s: AppState) => void; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial, (s) => materializeRecurring(s, currentMonth(), today(), uid))
  const [onboarding, setOnboarding] = useState(startOnboarding)

  // Avisa a cada mudança (depois que a pessoa escolheu como começar). O estado inicial não conta como mudança.
  const lastSent = useRef(state)
  useEffect(() => {
    if (onboarding || state === lastSent.current) return
    lastSent.current = state
    onChange?.(state)
  }, [state, onboarding, onChange])

  // Tema
  const theme = state.settings.theme
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches))
    apply()
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* sem armazenamento: só não lembra o tema na próxima abertura */
    }
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])

  const store = useMemo<Store>(() => {
    const catById = new Map(state.categories.map((c) => [c.id, c]))
    const accById = new Map(state.accounts.map((a) => [a.id, a]))
    return {
      state,
      catById,
      accById,
      onboarding,
      finishOnboarding: (mode, name) => {
        const base = mode === 'demo' ? sampleState() : emptyState()
        dispatch({ type: 'replace', state: { ...base, settings: { ...base.settings, theme: state.settings.theme, name: name.trim() } } })
        setOnboarding(false)
      },
      addTx: (tx) => {
        const id = uid()
        dispatch({
          type: 'tx/add',
          tx: { id, description: '', amount: 0, type: 'expense', categoryId: null, date: today(), method: 'Pix', paid: true, notes: '', createdAt: Date.now(), accountId: state.accounts[0]?.id ?? null, ...tx },
        })
        return id
      },
      addTxs: (txs) => dispatch({ type: 'tx/addMany', txs }),
      updateTx: (id, patch) => dispatch({ type: 'tx/update', id, patch }),
      deleteTx: (id) => {
        const tx = state.transactions.find((t) => t.id === id)
        dispatch({ type: 'tx/delete', id })
        return tx
      },
      restoreTx: (tx) => dispatch({ type: 'tx/restore', tx }),
      duplicateTx: (id) => dispatch({ type: 'tx/duplicate', id, newId: uid() }),
      payTxs: (ids, paid, paidFrom = null) => dispatch({ type: 'tx/pay', ids, paid, paidFrom }),
      addCat: (cat) => {
        const type = cat.type ?? 'expense'
        // Já existe uma com esse nome? Usa ela em vez de criar outra igual
        const same = cat.name ? state.categories.find((c) => c.type === type && normalize(c.name) === normalize(cat.name!)) : undefined
        if (same) return same.id
        const id = uid()
        const name = uniqueName(cat.name || 'Nova categoria', type, state.categories)
        dispatch({ type: 'cat/add', cat: { id, emoji: '🏷️', color: 'default', budget: 0, ...cat, name, type } })
        return id
      },
      updateCat: (id, patch) => {
        const cur = state.categories.find((c) => c.id === id)
        // Renomear para um nome que já existe vira "Mercado 2", para as duas não se confundirem
        const fixed = patch.name && cur ? { ...patch, name: uniqueName(patch.name, patch.type ?? cur.type, state.categories, id) } : patch
        dispatch({ type: 'cat/update', id, patch: fixed })
      },
      deleteCat: (id) => dispatch({ type: 'cat/delete', id }),
      addGoal: (goal) => {
        const id = uid()
        dispatch({ type: 'goal/add', goal: { id, name: 'Nova meta', emoji: '🎯', color: 'blue', target: 1000, saved: 0, deadline: null, ...goal } })
        return id
      },
      updateGoal: (id, patch) => dispatch({ type: 'goal/update', id, patch }),
      deleteGoal: (id) => dispatch({ type: 'goal/delete', id }),
      moveGoal: (goalId, amount, kind, date = today()) => dispatch({ type: 'goal/move', goalId, amount, kind, txId: uid(), date }),
      addRecurring: (rule) => {
        const id = uid()
        dispatch({ type: 'rec/add', rule: { ...rule, id, skipped: [], active: true }, untilMonth: currentMonth(), today: today(), makeId: uid })
        return id
      },
      updateRecurring: (id, patch) => {
        dispatch({ type: 'rec/update', id, patch, fromMonth: currentMonth() })
        // Reativar ou mudar o início pode exigir gerar meses que faltam
        dispatch({ type: 'rec/materialize', untilMonth: currentMonth(), today: today(), makeId: uid })
      },
      deleteRecurring: (id, removeFuture) => dispatch({ type: 'rec/delete', id, removeFrom: removeFuture ? currentMonth() : null }),
      addAccount: (a) => {
        const id = uid()
        dispatch({ type: 'acc/add', account: { id, name: 'Nova conta', emoji: '💳', color: 'blue', initial: 0, ...a } })
        return id
      },
      updateAccount: (id, patch) => dispatch({ type: 'acc/update', id, patch }),
      deleteAccount: (id) => dispatch({ type: 'acc/delete', id }),
      setSettings: (patch) => dispatch({ type: 'settings', patch }),
      replace: (s) => dispatch({ type: 'replace', state: s }),
    }
  }, [state, onboarding])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore fora do StoreProvider')
  return s
}
