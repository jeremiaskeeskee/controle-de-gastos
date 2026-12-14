import { describe, expect, it } from 'vitest'
import { categoryMonthlyAverage, dueLabel, formatWorkTime, goalMonthlyPace, monthsToGoal, spendToday, subscriptions, upcomingBills, workTime } from '../insights'
import { currentInvoice, invoiceFor, invoicesOf, nextToPay, type Card } from '../cards'
import { emptyState } from '../seed'
import type { AppState, Transaction } from '../types'

const TODAY = '2026-12-14' // dezembro tem 31 dias: faltam 18, contando hoje
let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({ id: `t${n++}`, description: 'x', amount: 10, type: 'expense', categoryId: null, date: TODAY, method: 'Pix', paid: true, notes: '', createdAt: 0, ...p })
const withTxs = (txs: Transaction[], patch: Partial<AppState> = {}): AppState => ({ ...emptyState(), transactions: txs, ...patch })

describe('quanto posso gastar hoje', () => {
  it('divide o que sobra pelos dias que faltam', () => {
    const s = withTxs([
      tx({ type: 'income', amount: 5000, date: '2026-12-05' }),
      tx({ amount: 1400, date: '2026-12-06' }), // já gasto
      tx({ amount: 200, date: '2026-12-20', paid: false }), // ainda vai vencer
      tx({ amount: 30 }), // gasto hoje
    ])
    const r = spendToday(s, TODAY)!
    expect(r.daysLeft).toBe(18)
    expect(r.perDay).toBeCloseTo((5000 - 1400 - 200) / 18, 2)
    expect(r.leftToday).toBeCloseTo(r.perDay - 30, 2)
    expect(r.monthLeft).toBe(5000 - 1400 - 200 - 30)
  })

  it('usa a renda das configurações quando ela ainda não foi lançada', () => {
    const s = withTxs([], { settings: { ...emptyState().settings, income: 3600 } })
    expect(spendToday(s, TODAY)!.perDay).toBe(200)
  })

  it('não mostra nada sem renda', () => {
    expect(spendToday(withTxs([tx({ amount: 50 })]), TODAY)).toBeNull()
  })

  it('nunca sugere valor negativo por dia', () => {
    const s = withTxs([tx({ type: 'income', amount: 100, date: '2026-12-01' }), tx({ amount: 500, date: '2026-12-02' })])
    const r = spendToday(s, TODAY)!
    expect(r.perDay).toBe(0)
    expect(r.monthLeft).toBe(-400)
  })
})

describe('preço em horas de trabalho', () => {
  const settings = { income: 3520, workHours: 176, showWorkHours: true } // R$ 20 por hora
  it('converte valores', () => {
    expect(workTime(10, settings)).toBe('30 min')
    expect(workTime(70, settings)).toBe('3h30')
    expect(workTime(400, settings)).toBe('2 dias e 4h')
  })
  it('some sem renda ou quando desligado', () => {
    expect(workTime(70, { ...settings, income: 0 })).toBeNull()
    expect(workTime(70, { ...settings, showWorkHours: false })).toBeNull()
  })
  it('formata horas redondas', () => {
    expect(formatWorkTime(2)).toBe('2h')
    expect(formatWorkTime(16)).toBe('2 dias')
  })
})

describe('fatura do cartão', () => {
  const card: Card = { id: 'c1', name: 'Cartão', emoji: '💳', color: 'purple', initial: 0, closingDay: 3, dueDay: 10 }
  it('compra até o fechamento entra na fatura do mês', () => {
    expect(invoiceFor(card, '2026-12-03')).toEqual({ key: '2026-12', closeDate: '2026-12-03', dueDate: '2026-12-10' })
    expect(invoiceFor(card, '2026-12-04')).toEqual({ key: '2027-01', closeDate: '2027-01-03', dueDate: '2027-01-10' })
  })
  it('vencimento antes do fechamento cai no mês seguinte', () => {
    expect(invoiceFor({ closingDay: 25, dueDay: 5 }, '2026-12-20')).toEqual({ key: '2027-01', closeDate: '2026-12-25', dueDate: '2027-01-05' })
  })
  it('ajusta o dia em meses curtos', () => {
    expect(invoiceFor({ closingDay: 31, dueDay: 8 }, '2027-02-15').closeDate).toBe('2027-02-28')
  })
  it('agrupa as compras e calcula a situação de cada fatura', () => {
    const txs = [
      tx({ accountId: 'c1', amount: 100, date: '2026-11-20', paid: true }), // fatura de dez, paga
      tx({ accountId: 'c1', amount: 50, date: '2026-12-01', paid: false }), // fatura de dez, fechada em 3/12
      tx({ accountId: 'c1', amount: 25.5, date: '2026-12-10', paid: false }), // fatura de jan, aberta
      tx({ accountId: 'outra', amount: 999, date: '2026-12-10' }),
    ]
    const inv = invoicesOf(card, txs, TODAY)
    expect(inv.map((i) => [i.key, i.total, i.status])).toEqual([
      ['2026-12', 150, 'atrasada'],
      ['2027-01', 25.5, 'aberta'],
    ])
    expect(inv[0].unpaid).toBe(50)
    expect(currentInvoice(card, txs, TODAY)?.key).toBe('2027-01')
    expect(nextToPay(card, txs, TODAY)?.key).toBe('2026-12')
  })
})

describe('raio-x das assinaturas', () => {
  it('junta contas fixas e cobranças repetidas', () => {
    const s = withTxs(
      [
        ...['2026-10-08', '2026-11-08', '2026-12-08'].map((date) => tx({ description: 'Disney+', amount: 33.9, date })),
        // gasto variável: várias vezes por mês, não é assinatura
        ...['2026-10-01', '2026-10-09', '2026-11-03', '2026-11-20', '2026-12-02', '2026-12-05'].map((date) => tx({ description: 'Padaria', amount: 15, date })),
        // valor muda demais: não é assinatura
        ...['2026-10-02', '2026-11-02', '2026-12-02'].map((date, i) => tx({ description: 'Luz', amount: [100, 160, 120][i], date })),
      ],
      { recurring: [{ id: 'r1', description: 'Netflix', amount: 44.9, type: 'expense', categoryId: null, method: 'Pix', accountId: null, day: 18, start: '2026-01', end: null, skipped: [], active: true }] },
    )
    const list = subscriptions(s, TODAY)
    expect(list.map((x) => [x.name, x.source, x.yearly])).toEqual([
      ['Netflix', 'fixa', 538.8],
      ['Disney+', 'detectada', 406.8],
    ])
  })
})

describe('simulador de metas', () => {
  it('calcula média de categoria e ritmo da meta', () => {
    const txs = [
      tx({ categoryId: 'c-rest', amount: 300, date: '2026-09-10' }),
      tx({ categoryId: 'c-rest', amount: 150, date: '2026-10-10' }),
      tx({ categoryId: 'c-rest', amount: 600, date: '2026-11-10' }),
      tx({ categoryId: 'c-rest', amount: 999, date: '2026-12-10' }), // mês atual não entra
      tx({ goalId: 'g', amount: 400, date: '2026-12-01' }),
      tx({ goalId: 'g', amount: 300, date: '2026-11-01' }),
      tx({ goalId: 'g', type: 'income', amount: 100, date: '2026-10-01' }),
    ]
    expect(categoryMonthlyAverage(txs, 'c-rest', TODAY)).toBe(350)
    expect(goalMonthlyPace(txs, 'g', TODAY)).toBe(200)
  })
  it('conta os meses até a meta', () => {
    expect(monthsToGoal(1000, 300)).toBe(4)
    expect(monthsToGoal(900, 300)).toBe(3)
    expect(monthsToGoal(0, 0)).toBe(0)
    expect(monthsToGoal(500, 0)).toBeNull()
  })
})

describe('lembretes', () => {
  it('lista contas não pagas que vencem logo e faturas fechadas', () => {
    const card: Card = { id: 'c1', name: 'Cartão', emoji: '💳', color: 'purple', initial: 0, closingDay: 3, dueDay: 16 }
    const s = withTxs(
      [
        tx({ id: 'atrasada', description: 'Luz', amount: 120, date: '2026-12-12', paid: false }),
        tx({ id: 'hoje', description: 'Internet', date: TODAY, paid: false }),
        tx({ id: 'longe', description: 'Aluguel', date: '2026-12-25', paid: false }),
        tx({ id: 'paga', description: 'Água', date: TODAY, paid: true }),
        tx({ accountId: 'c1', amount: 80, date: '2026-12-02', paid: false }), // fatura que fechou em 3/12 e vence 16/12
        tx({ accountId: 'c1', amount: 40, date: '2026-12-10', paid: false }), // fatura aberta: ainda não avisa
      ],
      { accounts: [card] },
    )
    const bills = upcomingBills(s, TODAY)
    expect(bills.map((b) => [b.title, b.days])).toEqual([
      ['Luz', -2],
      ['Internet', 0],
      ['Fatura Cartão', 2],
    ])
    expect(bills[2].amount).toBe(80)
  })
  it('escreve o prazo', () => {
    expect([-3, -1, 0, 1, 4].map(dueLabel)).toEqual(['Venceu há 3 dias', 'Venceu ontem', 'Vence hoje', 'Vence amanhã', 'Vence em 4 dias'])
  })
})
