import { describe, expect, it } from 'vitest'
import { materializeRecurring, recurringDate, splitInstallments } from '../recurring'
import { makeId, rule, state } from './fixtures'

describe('materializeRecurring', () => {
  it('cria um lançamento por mês, do início até o mês atual', () => {
    const s = materializeRecurring(state({ recurring: [rule({ start: '2026-01' })] }), '2026-04', '2026-04-02', makeId)
    expect(s.transactions.map((t) => t.date).sort()).toEqual(['2026-01-05', '2026-02-05', '2026-03-05', '2026-04-05'])
  })

  it('marca como pago só o que já venceu', () => {
    const s = materializeRecurring(state({ recurring: [rule({ start: '2026-04' })] }), '2026-04', '2026-04-02', makeId)
    expect(s.transactions[0].paid).toBe(false)
  })

  it('não duplica ao rodar de novo', () => {
    const once = materializeRecurring(state({ recurring: [rule()] }), '2026-03', '2026-03-10', makeId)
    const twice = materializeRecurring(once, '2026-03', '2026-03-10', makeId)
    expect(twice).toBe(once)
    expect(twice.transactions).toHaveLength(3)
  })

  it('respeita meses pulados, regra pausada e data de término', () => {
    const s = materializeRecurring(
      state({ recurring: [rule({ id: 'a', skipped: ['2026-02'] }), rule({ id: 'b', active: false }), rule({ id: 'c', end: '2026-02' })] }),
      '2026-03',
      '2026-03-31',
      makeId,
    )
    const by = (id: string) => s.transactions.filter((t) => t.recurringId === id).map((t) => t.date.slice(0, 7))
    expect(by('a')).toEqual(expect.arrayContaining(['2026-01', '2026-03']))
    expect(by('a')).not.toContain('2026-02')
    expect(by('b')).toEqual([])
    expect(by('c').sort()).toEqual(['2026-01', '2026-02'])
  })

  it('dia 31 cai no último dia dos meses curtos', () => {
    expect(recurringDate({ day: 31 }, '2026-02')).toBe('2026-02-28')
    expect(recurringDate({ day: 31 }, '2026-04')).toBe('2026-04-30')
  })
})

describe('splitInstallments', () => {
  const base = { type: 'expense' as const, categoryId: null, method: 'Cartão de crédito' as const, notes: '', createdAt: 0 }

  it('divide em parcelas mensais que somam exatamente o total', () => {
    const p = splitInstallments(base, { description: 'Geladeira', total: 1000, count: 3, firstDate: '2026-01-31', todayISO: '2026-02-01', group: 'g', makeId })
    expect(p.map((x) => x.amount)).toEqual([333.34, 333.33, 333.33])
    expect(Math.round(p.reduce((s, x) => s + x.amount, 0) * 100) / 100).toBe(1000)
    expect(p.map((x) => x.date)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31'])
    expect(p.map((x) => x.description)).toEqual(['Geladeira (1/3)', 'Geladeira (2/3)', 'Geladeira (3/3)'])
    expect(p.map((x) => x.paid)).toEqual([true, false, false])
    expect(p.every((x) => x.installment?.group === 'g' && x.installment.total === 3)).toBe(true)
  })
})
