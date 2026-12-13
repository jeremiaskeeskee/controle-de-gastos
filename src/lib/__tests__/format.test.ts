import { describe, expect, it } from 'vitest'
import { daysInMonth, parseMoney, pct, shiftMonth } from '../format'

describe('parseMoney', () => {
  it.each([
    ['1.500', 1500],
    ['R$ 2.000', 2000],
    ['1.234,56', 1234.56],
    ['1.234.567,8', 1234567.8],
    ['12,5', 12.5],
    ['12.50', 12.5],
    ['45', 45],
    ['0,99', 0.99],
    ['', 0],
    ['abc', 0],
  ])('"%s" vira %d', (raw, expected) => {
    expect(parseMoney(raw)).toBe(expected)
  })

  it('nunca devolve valor negativo', () => {
    expect(parseMoney('-50')).toBe(50)
    expect(parseMoney('-1.234,00')).toBe(1234)
  })

  it('arredonda para centavos', () => {
    expect(parseMoney('10,999')).toBe(11)
  })
})

describe('datas', () => {
  it('avança e volta meses atravessando o ano', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-03', -14)).toBe('2025-01')
  })
  it('sabe quantos dias tem cada mês', () => {
    expect(daysInMonth('2026-02')).toBe(28)
    expect(daysInMonth('2028-02')).toBe(29)
    expect(daysInMonth('2026-12')).toBe(31)
  })
})

describe('pct', () => {
  it('não divide por zero', () => {
    expect(pct(10, 0)).toBe(0)
    expect(pct(50, 200)).toBe(25)
  })
})
