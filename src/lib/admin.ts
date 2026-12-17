import { useEffect, useState } from 'react'
import { supabase } from './cloud'
import { useAuth } from './auth'
import type { PlanoId } from './acesso'

/*
 * Painel do admin: ver as contas e liberar acesso de graça.
 *
 * A segurança está no banco (supabase/schema.sql, "painel do admin"):
 * - só quem está na tabela "admins" recebe a lista de contas;
 * - só admin consegue mudar o acesso de outra conta.
 * Esconder o menu aqui no app é só para não confundir quem não é admin.
 */

/** Uma conta, do jeito que admin_contas() devolve. Só quantidades, nada dos gastos da pessoa. */
export interface ContaAdmin {
  user_id: string
  email: string
  nome: string | null
  criada_em: string
  ultimo_acesso: string | null
  /** 'email' ou 'google' */
  entrou_com: string
  inicio_teste: string | null
  pago_ate: string | null
  plano: PlanoId | null
  /** acesso liberado pelo admin, sem pagamento */
  cortesia: boolean
  nota: string | null
  /** como paga; vazio conta como mensal */
  periodo: 'mensal' | 'anual' | null
  transacoes: number
  metas: number
  /** quanto o caderno ocupa no banco, em bytes */
  tamanho: number
  ultima_alteracao: string | null
}

/** Números gerais para o quadro de uso dos planos grátis */
export interface UsoAdmin {
  banco_bytes: number
  /** quem fez login neste mês */
  ativos_mes: number
  /** quem fez login nos últimos 7 dias */
  ativos_7d: number
  /** contas criadas nos últimos 7 dias */
  novas_7d: number
}

/** Limites dos planos grátis (Supabase Free e Vercel Hobby). Se trocar de plano, atualize aqui. */
export const LIMITES = {
  bancoBytes: 500 * 1024 * 1024,
  ativosMes: 50_000,
  trafegoBancoGb: 5,
  transferenciaSiteGb: 100,
}

/** Endereço do painel de uso do Supabase deste projeto (tirado do endereço do banco) */
export function painelSupabase() {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? import.meta.env.NEXT_PUBLIC_SUPABASE_URL) as string | undefined
  const ref = url?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
  return ref ? `https://supabase.com/dashboard/project/${ref}/usage` : 'https://supabase.com/dashboard'
}
export const PAINEL_VERCEL = 'https://vercel.com/dashboard'

// Guarda a resposta por conta, para não perguntar ao banco a cada troca de página
const cache = new Map<string, boolean>()

/** true se a pessoa logada é admin, null enquanto ainda pergunta ao banco. No modo demonstração, false. */
export function useIsAdmin(): boolean | null {
  const { user, guest } = useAuth()
  const id = !guest && supabase && user ? user.id : null
  const [resposta, setResposta] = useState<{ id: string; admin: boolean } | null>(null)

  useEffect(() => {
    if (!id || !supabase || cache.has(id) || simulando()) return
    let ativo = true
    supabase.rpc('is_admin').then(({ data, error }) => {
      // Erro (ex.: a função ainda não foi criada no banco) = não mostra nada de admin
      const admin = !error && data === true
      if (!error) cache.set(id, admin)
      if (ativo) setResposta({ id, admin })
    })
    return () => {
      ativo = false
    }
  }, [id])

  if (simulando()) return true
  if (!id) return false
  return cache.get(id) ?? (resposta?.id === id ? resposta.admin : null)
}

export async function listarContas(): Promise<ContaAdmin[]> {
  if (simulando()) return contasExemplo
  if (!supabase) return []
  const { data, error } = await supabase.rpc('admin_contas')
  if (error) throw new Error('Não foi possível carregar as contas. Confira se a parte do painel do admin de supabase/schema.sql já foi rodada no SQL Editor.')
  return ((data ?? []) as ContaAdmin[]).map((c) => ({
    ...c,
    transacoes: Number(c.transacoes ?? 0),
    metas: Number(c.metas ?? 0),
    tamanho: Number(c.tamanho ?? 0),
  }))
}

/** null se deu erro: a tela só esconde os números */
export async function obterUso(): Promise<UsoAdmin | null> {
  if (simulando()) return { banco_bytes: 38 * 1024 * 1024, ativos_mes: 5, ativos_7d: 4, novas_7d: 2 }
  if (!supabase) return null
  const { data, error } = await supabase.rpc('admin_uso')
  const linha = (data as UsoAdmin[] | null)?.[0]
  if (error || !linha) return null
  return {
    banco_bytes: Number(linha.banco_bytes),
    ativos_mes: Number(linha.ativos_mes),
    ativos_7d: Number(linha.ativos_7d),
    novas_7d: Number(linha.novas_7d),
  }
}

/** ate = null tira a liberação. Devolve a mensagem de erro, ou null se deu certo. */
export async function definirAcesso(alvo: string, ate: string | null, plano: PlanoId | null, nota: string): Promise<string | null> {
  if (simulando()) {
    contasExemplo = contasExemplo.map((c) =>
      c.user_id === alvo ? { ...c, pago_ate: ate, plano: ate ? plano : null, cortesia: !!ate, nota: nota.trim() || null } : c,
    )
    return null
  }
  if (!supabase) return 'Sem conexão com o servidor.'
  const { error } = await supabase.rpc('admin_definir_acesso', { alvo, ate, plano_novo: plano, nota_nova: nota })
  return error ? 'Não foi possível salvar. Tente de novo.' : null
}

/*
 * Só no computador de quem programa (npm run dev), para ver o painel sem banco:
 *   localStorage.setItem('caderno:dev:admin', '1')   → aparece o menu do admin com contas de exemplo
 *   localStorage.removeItem('caderno:dev:admin')     → volta ao normal
 * No site publicado isto não existe.
 */
function simulando() {
  return import.meta.env.DEV && localStorage.getItem('caderno:dev:admin') === '1'
}

const diasAtras = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d
}
const dia = (n: number) => {
  const d = diasAtras(n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const exemplo = (c: Partial<ContaAdmin> & Pick<ContaAdmin, 'user_id' | 'email'>, criadaHa: number, acessoHa: number): ContaAdmin => ({
  nome: null,
  criada_em: diasAtras(criadaHa).toISOString(),
  ultimo_acesso: diasAtras(acessoHa).toISOString(),
  ultima_alteracao: diasAtras(acessoHa).toISOString(),
  entrou_com: 'google',
  inicio_teste: dia(criadaHa),
  pago_ate: null,
  plano: null,
  cortesia: false,
  nota: null,
  periodo: null,
  transacoes: 0,
  metas: 0,
  tamanho: 600,
  ...c,
})

let contasExemplo: ContaAdmin[] = import.meta.env.DEV
  ? [
      exemplo({ user_id: 'a1', email: 'marina@exemplo.com', nome: 'Marina', transacoes: 42, metas: 1, tamanho: 21000 }, 2, 0),
      exemplo({ user_id: 'a2', email: 'rafael@exemplo.com', nome: 'Rafael', entrou_com: 'email', transacoes: 120, metas: 2, tamanho: 64000 }, 12, 1),
      exemplo({ user_id: 'a3', email: 'ana@exemplo.com', nome: 'Ana', transacoes: 15, tamanho: 9000 }, 20, 6),
      exemplo({ user_id: 'a4', email: 'carla@exemplo.com', nome: 'Carla', entrou_com: 'email', pago_ate: dia(-365), plano: 'completo', cortesia: true, nota: 'Amiga, testando o app', transacoes: 310, metas: 3, tamanho: 140000 }, 30, 0),
      exemplo({ user_id: 'a5', email: 'julia@exemplo.com', nome: 'Júlia', pago_ate: dia(-20), plano: 'basico', periodo: 'mensal', transacoes: 88, metas: 1, tamanho: 61000 }, 40, 0),
      exemplo({ user_id: 'a6', email: 'bruno@exemplo.com', nome: 'Bruno', entrou_com: 'email', pago_ate: dia(-330), plano: 'completo', periodo: 'anual', transacoes: 205, metas: 4, tamanho: 98000 }, 50, 2),
      exemplo({ user_id: 'a7', email: 'novo@exemplo.com' }, 0, 0),
    ]
  : []
