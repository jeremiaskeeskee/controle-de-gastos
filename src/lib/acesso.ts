import { supabase } from './cloud'

/*
 * Quem pode usar o app agora: teste grátis, plano pago (ou liberado pelo admin) ou acesso encerrado.
 *
 * - Toda conta nova ganha DIAS_GRATIS dias grátis, contados do dia do cadastro.
 * - Depois disso, só usa quem tem plano (pago_ate no futuro).
 * - Com o acesso encerrado, a pessoa vê os planos e ainda consegue baixar os próprios dados.
 *
 * As datas ficam na tabela "assinaturas" do Supabase, que só o servidor altera.
 * O bloqueio na tela é a parte visível: a trava de verdade está no banco
 * (supabase/schema.sql, "trava do teste grátis"), que recusa salvar o caderno.
 *
 * O modo demonstração não tem conta, então nunca bloqueia.
 */

/** Se mudar aqui, mude também o 14 de acesso_ativo() em supabase/schema.sql */
export const DIAS_GRATIS = 14

export type PlanoId = 'basico' | 'completo'

/** Planos e preços num lugar só (página Planos, tela de teste encerrado e painel do admin) */
export const PLANOS: { id: PlanoId; nome: string; mensal: number; anual: number; para: string; itens: string[] }[] = [
  {
    id: 'basico',
    nome: 'Básico',
    mensal: 7.9,
    anual: 79,
    para: 'O essencial para lançar os gastos e saber para onde vai o dinheiro.',
    itens: [
      'Lançamentos sem limite, também por frase',
      'Visão geral com saldo livre e gráficos',
      'Até 2 contas, 3 orçamentos e 1 meta',
      'Contas fixas e parcelas automáticas',
      'Relatório do ano na tela',
      'Backup e planilha dos seus dados quando quiser',
    ],
  },
  {
    id: 'completo',
    nome: 'Completo',
    mensal: 16.9,
    anual: 129,
    para: 'Para planejar o mês, cuidar dos cartões e fechar o ano sem susto.',
    itens: [
      'Tudo o que tem no Básico',
      'Contas, cartões, orçamentos e metas sem limite',
      'Faturas do cartão com pagar fatura',
      'Lembretes das contas a vencer',
      'Relatório do ano em PDF para guardar ou imprimir',
    ],
  },
]

export const nomePlano = (id: PlanoId | null) => PLANOS.find((p) => p.id === id)?.nome ?? '—'

/** O que o servidor guarda sobre cada conta */
export interface Assinatura {
  /** 'AAAA-MM-DD': dia em que o teste grátis começou (o do cadastro) */
  inicio_teste: string
  /** 'AAAA-MM-DD': até quando tem acesso (null = nunca pagou nem foi liberado) */
  pago_ate: string | null
  plano: PlanoId | null
}

export type Acesso =
  | { tipo: 'livre' }
  | { tipo: 'teste'; diasRestantes: number; fim: Date }
  | { tipo: 'pago'; plano: PlanoId | null; ate: Date }
  | { tipo: 'encerrado'; fim: Date }

const DIA = 86_400_000
const deData = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d)
}

/** Função pura (testada): a situação da conta num certo momento */
export function situacaoAcesso(a: Assinatura | null, agora: Date): Acesso {
  // Sem informação (modo demonstração, ou o servidor ainda não respondeu): não trava ninguém
  if (!a) return { tipo: 'livre' }
  if (a.pago_ate) {
    // O dia pago vale inteiro: pago até 10/02 usa até 10/02 às 23:59
    const ate = new Date(deData(a.pago_ate).getTime() + DIA - 1)
    if (ate >= agora) return { tipo: 'pago', plano: a.plano, ate }
  }
  // Cadastrou dia 01 → usa de graça do dia 01 ao dia 14 inteiro; no dia 15 encerra
  const fim = new Date(deData(a.inicio_teste).getTime() + DIAS_GRATIS * DIA)
  if (agora >= fim) return { tipo: 'encerrado', fim }
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())
  return { tipo: 'teste', diasRestantes: Math.round((fim.getTime() - hoje.getTime()) / DIA), fim }
}

/** "Último dia do teste grátis" ou "Faltam 9 dias de teste grátis" */
export const textoDiasRestantes = (n: number) => (n <= 1 ? 'Último dia do teste grátis' : `Faltam ${n} dias de teste grátis`)

/** Lê a assinatura da conta logada. null se não achar ou der erro (aí ninguém é travado). */
export async function buscarAssinatura(userId: string): Promise<Assinatura | null> {
  const simulada = simulacaoDev(new Date())
  if (simulada) return simulada
  if (!supabase) return null
  const { data, error } = await supabase.from('assinaturas').select('inicio_teste, pago_ate, plano').eq('user_id', userId).maybeSingle()
  if (error || !data) return null
  return data as Assinatura
}

/*
 * Só no computador de quem programa (npm run dev): para ver as telas sem esperar 14 dias.
 * No console do navegador:
 *   localStorage.setItem('caderno:dev:acesso', 'encerrado')   → tela de teste encerrado
 *   localStorage.setItem('caderno:dev:acesso', '3')           → faltam 3 dias
 *   localStorage.removeItem('caderno:dev:acesso')             → volta ao normal
 * No site publicado isto não existe.
 */
export function simulacaoDev(agora: Date): Assinatura | null {
  if (!import.meta.env.DEV) return null
  const v = localStorage.getItem('caderno:dev:acesso')
  if (!v) return null
  const inicio = (dias: number) => {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - dias)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  if (v === 'encerrado') return { inicio_teste: inicio(DIAS_GRATIS), pago_ate: null, plano: null }
  const n = Number(v)
  return Number.isFinite(n) ? { inicio_teste: inicio(DIAS_GRATIS - n), pago_ate: null, plano: null } : null
}
