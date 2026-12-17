import { describe, expect, it } from 'vitest'
import { DIAS_GRATIS, situacaoAcesso } from '../acesso'

// Meio-dia, para não depender de fuso no limite do dia
const em = (iso: string, hora = 12) => new Date(`${iso}T${String(hora).padStart(2, '0')}:00:00`)

describe('situacaoAcesso', () => {
  it('sem assinatura não trava ninguém', () => {
    expect(situacaoAcesso(null, em('2026-03-01')).tipo).toBe('livre')
  })

  it('no dia do cadastro faltam todos os dias grátis', () => {
    const a = situacaoAcesso({ inicio_teste: '2026-03-01', pago_ate: null, plano: null }, em('2026-03-01'))
    expect(a).toMatchObject({ tipo: 'teste', diasRestantes: DIAS_GRATIS })
  })

  it('o último dia do teste ainda vale inteiro', () => {
    const a = situacaoAcesso({ inicio_teste: '2026-03-01', pago_ate: null, plano: null }, em('2026-03-14', 23))
    expect(a).toMatchObject({ tipo: 'teste', diasRestantes: 1 })
  })

  it('no dia seguinte ao último, encerra', () => {
    expect(situacaoAcesso({ inicio_teste: '2026-03-01', pago_ate: null, plano: null }, em('2026-03-15', 0)).tipo).toBe('encerrado')
  })

  it('plano pago vale até o fim do dia pago, mesmo com o teste vencido', () => {
    const a = { inicio_teste: '2026-01-01', pago_ate: '2026-03-10', plano: 'completo' as const }
    expect(situacaoAcesso(a, em('2026-03-10', 23))).toMatchObject({ tipo: 'pago', plano: 'completo' })
    expect(situacaoAcesso(a, em('2026-03-11', 0)).tipo).toBe('encerrado')
  })

  it('plano vencido durante o teste volta para o teste', () => {
    const a = situacaoAcesso({ inicio_teste: '2026-03-01', pago_ate: '2026-02-01', plano: 'basico' }, em('2026-03-05'))
    expect(a.tipo).toBe('teste')
  })
})
