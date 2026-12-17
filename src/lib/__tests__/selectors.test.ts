import { describe, expect, it } from 'vitest'
import { byCategory, freeToSave, goalMoveDate, inMonth, totals } from '../selectors'
import { defaultCategories } from '../seed'
import { tx } from './fixtures'

describe('totals', () => {
  it('soma receitas, despesas, saldo e o que falta pagar', () => {
    const t = totals([tx({ type: 'income', amount: 5000 }), tx({ amount: 1200 }), tx({ amount: 300, paid: false }), tx({ type: 'income', amount: 50, paid: false })])
    expect(t).toEqual({ income: 5050, expense: 1500, saved: 0, balance: 3550, pending: 300 })
  })

  it('guardar numa meta não é gasto e retirar não é receita, mas o guardado não fica livre', () => {
    const t = totals([
      tx({ type: 'income', amount: 6500 }),
      tx({ amount: 5000 }),
      tx({ amount: 800, goalId: 'g', categoryId: 'c-metas' }), // guardou
      tx({ type: 'income', amount: 300, goalId: 'g', categoryId: 'c-metas-resgate' }), // retirou
      tx({ amount: 100, goalId: 'g', paid: false }), // guardar agendado não entra no "a pagar"
    ])
    expect(t).toEqual({ income: 6500, expense: 5000, saved: 600, balance: 900, pending: 0 })
  })

  it('o saldo continua igual ao de antes da mudança (entrou − saiu)', () => {
    const list = [tx({ type: 'income', amount: 1000 }), tx({ amount: 200 }), tx({ amount: 300, goalId: 'g' }), tx({ type: 'income', amount: 50, goalId: 'g' })]
    const cash = list.reduce((s, x) => s + (x.type === 'income' ? x.amount : -x.amount), 0)
    expect(totals(list).balance).toBe(cash)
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

  it('não mostra o dinheiro guardado em metas como gasto', () => {
    const r = byCategory([tx({ categoryId: 'c-mercado', amount: 80 }), tx({ categoryId: 'c-metas', amount: 500, goalId: 'g' })], defaultCategories())
    expect(r.map((x) => x.id)).toEqual(['c-mercado'])
  })
})

describe('goalMoveDate', () => {
  it('no mês atual usa hoje; no futuro, o dia 1º; no passado, o último dia', () => {
    expect(goalMoveDate('2026-12', '2026-12-17')).toBe('2026-12-17')
    expect(goalMoveDate('2027-01', '2026-12-17')).toBe('2027-01-01')
    expect(goalMoveDate('2026-02', '2026-12-17')).toBe('2026-02-28')
  })
})

describe('freeToSave', () => {
  const salario = tx({ type: 'income', amount: 3500, date: '2027-01-05' })
  it('é o saldo livre do mês, já descontando o que foi guardado', () => {
    const guardado = tx({ amount: 500, date: '2027-01-01', goalId: 'g1' })
    expect(freeToSave([salario, tx({ amount: 1000, date: '2027-01-10' }), guardado], '2027-01')).toBe(2000)
  })
  it('num mês sem receita não há nada para guardar', () => {
    expect(freeToSave([salario], '2026-12')).toBe(0)
  })
})
