import { describe, expect, it } from 'vitest'
import { buildReportPdf } from '../reportPdf'

const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const data = {
  year: 2026,
  owner: 'Ana 🙂',
  income: 27034.4,
  expense: 16328.92,
  balance: 10705.48,
  avgExpense: 4082.23,
  months: meses.map((label, i) => ({ label, income: i > 7 ? 6000 : 0, expense: i > 7 ? 4000 : 0, balance: i === 9 ? -300 : i > 7 ? 2000 : 0 })),
  categories: [
    { name: 'Moradia', value: 6000, pct: 37 },
    { name: '🍔 Restaurantes', value: 2100.5, pct: 13 },
  ],
}

describe('relatório em PDF', () => {
  it('gera um PDF de uma página com o ano no título', () => {
    const doc = buildReportPdf(data)
    expect(doc.getNumberOfPages()).toBe(1)
    const raw = doc.output()
    expect(raw.startsWith('%PDF')).toBe(true)
    expect(raw).toContain('Relat')
    expect(raw).toContain('2026')
  })

  it('funciona sem despesas no ano', () => {
    const doc = buildReportPdf({ ...data, expense: 0, categories: [] })
    expect(doc.output()).toContain('Sem despesas')
  })
})
