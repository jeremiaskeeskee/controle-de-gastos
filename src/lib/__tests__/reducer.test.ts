import { describe, expect, it } from 'vitest'
import { GOAL_SAVE_CAT, reducer } from '../reducer'
import { makeId, rule, state, tx } from './fixtures'
import type { Goal } from '../types'

const goal = (patch: Partial<Goal> = {}): Goal => ({ id: 'g1', name: 'Viagem', emoji: '✈️', color: 'blue', target: 5000, saved: 1000, deadline: null, ...patch })

describe('metas', () => {
  it('guardar cria uma transação e aumenta o saldo da meta', () => {
    const s = reducer(state({ goals: [goal()] }), { type: 'goal/move', goalId: 'g1', amount: 250, kind: 'save', txId: 't1', date: '2026-05-01' })
    expect(s.goals[0].saved).toBe(1250)
    expect(s.transactions[0]).toMatchObject({ id: 't1', amount: 250, type: 'expense', goalId: 'g1', categoryId: GOAL_SAVE_CAT.id })
    expect(s.categories.some((c) => c.id === GOAL_SAVE_CAT.id)).toBe(true)
  })

  it('não deixa retirar mais do que está guardado', () => {
    const s = reducer(state({ goals: [goal({ saved: 100 })] }), { type: 'goal/move', goalId: 'g1', amount: 900, kind: 'withdraw', txId: 't1', date: '2026-05-01' })
    expect(s.goals[0].saved).toBe(0)
    expect(s.transactions[0]).toMatchObject({ amount: 100, type: 'income' })
  })

  it('excluir e desfazer devolvem o saldo da meta', () => {
    const saved = reducer(state({ goals: [goal()] }), { type: 'goal/move', goalId: 'g1', amount: 300, kind: 'save', txId: 't1', date: '2026-05-01' })
    const removedTx = saved.transactions[0]
    const deleted = reducer(saved, { type: 'tx/delete', id: 't1' })
    expect(deleted.goals[0].saved).toBe(1000)
    const restored = reducer(deleted, { type: 'tx/restore', tx: removedTx })
    expect(restored.goals[0].saved).toBe(1300)
    expect(restored.transactions).toHaveLength(1)
  })

  it('editar o valor de um depósito ajusta a meta', () => {
    const saved = reducer(state({ goals: [goal()] }), { type: 'goal/move', goalId: 'g1', amount: 300, kind: 'save', txId: 't1', date: '2026-05-01' })
    const edited = reducer(saved, { type: 'tx/update', id: 't1', patch: { amount: 500 } })
    expect(edited.goals[0].saved).toBe(1500)
  })
})

describe('transações', () => {
  it('desfazer não duplica se a transação já existe', () => {
    const t = tx()
    const s = reducer(state({ transactions: [t] }), { type: 'tx/restore', tx: t })
    expect(s.transactions).toHaveLength(1)
  })

  it('duplicar cria uma cópia solta (sem meta, fixa ou parcela)', () => {
    const t = tx({ goalId: 'g1', recurringId: 'r1', installment: { group: 'x', n: 1, total: 2 } })
    const s = reducer(state({ transactions: [t] }), { type: 'tx/duplicate', id: t.id, newId: 'copy' })
    expect(s.transactions.find((x) => x.id === 'copy')).toMatchObject({ goalId: null, recurringId: null, installment: null })
  })

  it('excluir categoria deixa as transações sem categoria', () => {
    const s = reducer(state({ transactions: [tx({ categoryId: 'c-mercado' })] }), { type: 'cat/delete', id: 'c-mercado' })
    expect(s.transactions[0].categoryId).toBeNull()
    expect(s.categories.some((c) => c.id === 'c-mercado')).toBe(false)
  })
})

describe('contas fixas', () => {
  const withRule = () => reducer(state(), { type: 'rec/add', rule: rule(), untilMonth: '2026-03', today: '2026-03-10', makeId })

  it('criar uma regra já gera os meses até hoje', () => {
    expect(withRule().transactions).toHaveLength(3)
  })

  it('excluir um lançamento da fixa pula aquele mês (não volta sozinho)', () => {
    const s = withRule()
    const feb = s.transactions.find((t) => t.date.startsWith('2026-02'))!
    const deleted = reducer(s, { type: 'tx/delete', id: feb.id })
    expect(deleted.recurring[0].skipped).toEqual(['2026-02'])
    const again = reducer(deleted, { type: 'rec/materialize', untilMonth: '2026-03', today: '2026-03-10', makeId })
    expect(again.transactions).toHaveLength(2)
    // …e desfazer tira o mês da lista de pulados
    const restored = reducer(deleted, { type: 'tx/restore', tx: feb })
    expect(restored.recurring[0].skipped).toEqual([])
  })

  it('editar a regra muda só os lançamentos não pagos daqui pra frente', () => {
    const s = reducer(state(), { type: 'rec/add', rule: rule(), untilMonth: '2026-03', today: '2026-03-01', makeId })
    const edited = reducer(s, { type: 'rec/update', id: 'r1', patch: { amount: 1600 }, fromMonth: '2026-03' })
    const amounts = Object.fromEntries(edited.transactions.map((t) => [t.date.slice(0, 7), t.amount]))
    expect(amounts).toEqual({ '2026-01': 1500, '2026-02': 1500, '2026-03': 1600 })
  })

  it('definir uma data de fim apaga os lançamentos depois dela', () => {
    const s = reducer(state(), { type: 'rec/add', rule: rule(), untilMonth: '2026-03', today: '2026-03-01', makeId })
    const ended = reducer(s, { type: 'rec/update', id: 'r1', patch: { end: '2026-02' }, fromMonth: '2026-03' })
    expect(ended.transactions.map((t) => t.date.slice(0, 7)).sort()).toEqual(['2026-01', '2026-02'])
  })

  it('excluir a regra mantém o histórico pago como avulso', () => {
    const s = reducer(state(), { type: 'rec/add', rule: rule(), untilMonth: '2026-03', today: '2026-03-01', makeId })
    const del = reducer(s, { type: 'rec/delete', id: 'r1', removeFrom: '2026-03' })
    expect(del.recurring).toHaveLength(0)
    expect(del.transactions).toHaveLength(2)
    expect(del.transactions.every((t) => t.recurringId === null)).toBe(true)
  })

  it('paga várias transações de uma vez (fatura do cartão) e desfaz', () => {
    const a = tx({ id: 'a', paid: false })
    const b = tx({ id: 'b', paid: false })
    const paid = reducer(state({ transactions: [a, b] }), { type: 'tx/pay', ids: ['a', 'b'], paid: true, paidFrom: 'banco' })
    expect(paid.transactions.map((t) => [t.paid, t.paidFrom])).toEqual([
      [true, 'banco'],
      [true, 'banco'],
    ])
    const undone = reducer(paid, { type: 'tx/pay', ids: ['a'], paid: false, paidFrom: null })
    expect(undone.transactions.find((t) => t.id === 'a')).toMatchObject({ paid: false, paidFrom: null })
  })
})
