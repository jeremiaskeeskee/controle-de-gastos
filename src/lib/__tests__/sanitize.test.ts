import { describe, expect, it } from 'vitest'
import { sanitizeState } from '../sanitize'

describe('sanitizeState', () => {
  it('recusa o que não parece um backup do Caderno', () => {
    expect(sanitizeState(null)).toBeNull()
    expect(sanitizeState('oi')).toBeNull()
    expect(sanitizeState({ foo: 1 })).toBeNull()
  })

  it('aceita backups antigos (sem contas e fixas) completando o que falta', () => {
    const s = sanitizeState({ version: 1, transactions: [{ id: 't', amount: 10, date: '2026-01-01' }], categories: [], goals: [], settings: { theme: 'dark', name: 'Ana', sidebarOpen: true } })
    expect(s).not.toBeNull()
    expect(s!.recurring).toEqual([])
    expect(s!.accounts.length).toBeGreaterThan(0)
    expect(s!.transactions[0].accountId).toBe(s!.accounts[0].id)
    expect(s!.settings).toMatchObject({ theme: 'dark', name: 'Ana' })
  })

  it('descarta itens quebrados e corrige campos inválidos', () => {
    const s = sanitizeState({
      version: 1,
      transactions: [
        { id: 'ok', description: 'Mercado', amount: -50, type: 'expense', date: '2026-05-01', method: 'Pix', paid: true },
        { id: 'sem-data', amount: 10 },
        'lixo',
        { id: 'metodo', amount: 'abc', date: '2026-05-02', method: 'Cheque', type: 'xyz' },
      ],
      categories: [],
      goals: [],
      settings: {},
    })!
    expect(s.transactions.map((t) => t.id)).toEqual(['ok', 'metodo'])
    expect(s.transactions[0].amount).toBe(50)
    expect(s.transactions[1]).toMatchObject({ amount: 0, method: 'Pix', type: 'expense' })
  })

  it('completa as configurações novas e valida o cartão de crédito', () => {
    const s = sanitizeState({
      version: 1,
      transactions: [{ id: 't', amount: 10, date: '2026-01-01', accountId: 'cc', paidFrom: 'a1' }],
      accounts: [
        { id: 'a1', name: 'Banco' },
        { id: 'cc', name: 'Cartão', closingDay: 3, dueDay: 10 },
        { id: 'meio', name: 'Só fechamento', closingDay: 40 },
      ],
      settings: { income: -3000, workHours: 'x' },
    })!
    expect(s.settings).toMatchObject({ income: 3000, workHours: 176, showWorkHours: true, reminders: false })
    expect(s.accounts.map((a) => [a.id, a.closingDay, a.dueDay])).toEqual([
      ['a1', null, null],
      ['cc', 3, 10],
      ['meio', null, null],
    ])
    expect(s.transactions[0].paidFrom).toBe('a1')
  })
})
