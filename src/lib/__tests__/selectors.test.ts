import { describe, expect, it } from 'vitest'
import { byCategory, inMonth, totals } from '../selectors'
import { defaultCategories } from '../seed'
import { tx } from './fixtures'

describe('totals', () => {
  it('soma receitas, despesas, saldo e o que falta pagar', () => {
    const t = totals([tx({ type: 'income', amount: 5000 }), tx({ amount: 1200 }), tx({ amount: 300, paid: false }), tx({ type: 'income', amount: 50, paid: false })])
    expect(t).toEqual({ income: 5050, expense: 1500, balance: 3550, pending: 300 })
  })
})

describe('inMonth', () => {
  it('filtra pelo mês da data', () => {
    const list = [tx({ date: '2026-05-01' }), tx({ date: '2026-05-31' }), tx({ date: '2026-06-01' })]
    expect(inMonth(list, '2026-05')).toHaveLength(2)
  })
})

describe('byCategory', () => {
  it('agrupa e ordena do maior para o menor, com "sem categoria" separado', () => {
    const r = byCategory([tx({ categoryId: 'c-mercado', amount: 80 }), tx({ categoryId: 'c-moradia', amount: 1500 }), tx({ categoryId: 'c-mercado', amount: 40 }), tx({ amount: 10 }), tx({ type: 'income', amount: 999 })], defaultCategories())
    expect(r.map((x) => [x.id, x.value])).toEqual([
      ['c-moradia', 1500],
      ['c-mercado', 120],
      ['__none', 10],
    ])
    expect(r[0].cat?.name).toBe('Moradia')
  })
})
