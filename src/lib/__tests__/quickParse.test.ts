import { describe, expect, it } from 'vitest'
import { learnCategory, parseQuick } from '../quickParse'
import { defaultAccounts, defaultCategories } from '../seed'
import type { Transaction } from '../types'

// 14/12/2026 é uma segunda-feira
const TODAY = '2026-12-14'
const tx = (description: string, categoryId: string, type: 'expense' | 'income' = 'expense'): Transaction => ({
  id: description + categoryId,
  description,
  amount: 10,
  type,
  categoryId,
  date: '2026-11-01',
  method: 'Pix',
  paid: true,
  notes: '',
  createdAt: 0,
})
const ctx = (history: Transaction[] = []) => ({ categories: defaultCategories(), accounts: defaultAccounts(), history, today: TODAY })
const parse = (s: string, history?: Transaction[]) => parseQuick(s, ctx(history))

describe('lançamento por frase', () => {
  it('entende valor, data, pagamento e categoria', () => {
    expect(parse('uber 23,50 ontem crédito')).toMatchObject({ amount: 23.5, description: 'Uber', date: '2026-12-13', method: 'Cartão de crédito', categoryId: 'c-transporte', type: 'expense' })
  })

  it('aceita o valor em qualquer posição e com R$', () => {
    expect(parse('R$ 1.234,56 aluguel')).toMatchObject({ amount: 1234.56, description: 'Aluguel', categoryId: 'c-moradia' })
    expect(parse('mercado 187.40 pix')).toMatchObject({ amount: 187.4, method: 'Pix', categoryId: 'c-mercado' })
  })

  it('reconhece receitas', () => {
    expect(parse('recebi salário 5000')).toMatchObject({ type: 'income', amount: 5000, categoryId: 'c-salario', description: 'Salário' })
    expect(parse('+ 300 venda bicicleta')).toMatchObject({ type: 'income', amount: 300 })
  })

  it('entende datas escritas de vários jeitos', () => {
    expect(parse('padaria 12 anteontem').date).toBe('2026-12-12')
    expect(parse('padaria 12 dia 5').date).toBe('2026-12-05')
    expect(parse('padaria 12 dia 20').date).toBe('2026-11-20') // dia 20 ainda não chegou: mês passado
    expect(parse('padaria 12 05/11').date).toBe('2026-11-05')
    expect(parse('padaria 12 sexta').date).toBe('2026-12-11')
    expect(parse('padaria 12 segunda').date).toBe('2026-12-14')
    expect(parse('padaria 12').date).toBe(TODAY)
  })

  it('não confunde débito com crédito', () => {
    expect(parse('farmácia 40 cartão de débito').method).toBe('Cartão de débito')
    expect(parse('farmácia 40 no cartão').method).toBe('Cartão de crédito')
  })

  it('entende parcelas', () => {
    expect(parse('geladeira 3000 em 10x')).toMatchObject({ amount: 3000, installments: 10, description: 'Geladeira' })
  })

  it('reconhece a conta pelo nome', () => {
    expect(parse('café 8 carteira')).toMatchObject({ accountId: 'a-carteira', description: 'Café', categoryId: 'c-restaurantes' })
  })

  it('aprende a categoria com o histórico', () => {
    const history = [tx('Pet shop', 'c-outros'), tx('Pet shop', 'c-outros'), tx('Pet shop', 'c-lazer')]
    expect(parse('pet shop 80', history).categoryId).toBe('c-outros')
    expect(learnCategory('Pet shop banho', 'expense', history)).toBe('c-outros')
  })

  it('usa o nome da categoria escrito na frase', () => {
    expect(parse('presente mãe 120 outros').categoryId).toBe('c-outros')
  })

  it('ignora pontuação e mantém os acentos da descrição', () => {
    expect(parse('Almoço, 35 hoje!')).toMatchObject({ amount: 35, description: 'Almoço' })
  })

  it('mantém as palavras de ligação no meio da descrição', () => {
    expect(parse('conta de luz 180').description).toBe('conta de luz'.replace(/^c/, 'C'))
    expect(parse('almoço com os amigos do trabalho 80 no crédito').description).toBe('Almoço com os amigos do trabalho')
    expect(parse('paguei o iptu 300 no pix').description).toBe('IPTU')
  })

  it('dia que o mês passado não tem vira o último dia dele', () => {
    expect(parse('academia 90 dia 31').date).toBe('2026-11-30')
  })

  it('sem valor devolve zero', () => {
    expect(parse('netflix').amount).toBe(0)
  })
})
