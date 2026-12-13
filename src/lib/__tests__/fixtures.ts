import type { AppState, Recurring, Transaction } from '../types'
import { emptyState } from '../seed'

let n = 0
export const makeId = () => `id-${++n}`

export const tx = (patch: Partial<Transaction> = {}): Transaction => ({
  id: makeId(),
  description: 'Teste',
  amount: 100,
  type: 'expense',
  categoryId: null,
  date: '2026-05-10',
  method: 'Pix',
  paid: true,
  notes: '',
  createdAt: 0,
  ...patch,
})

export const rule = (patch: Partial<Recurring> = {}): Recurring => ({
  id: 'r1',
  description: 'Aluguel',
  amount: 1500,
  type: 'expense',
  categoryId: 'c-moradia',
  method: 'Pix',
  accountId: null,
  day: 5,
  start: '2026-01',
  end: null,
  skipped: [],
  active: true,
  ...patch,
})

export const state = (patch: Partial<AppState> = {}): AppState => ({ ...emptyState(), ...patch })
