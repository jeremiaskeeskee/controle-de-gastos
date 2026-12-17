import { useEffect, useState } from 'react'
import { supabase } from './cloud'
import { useAuth } from './auth'

/*
 * Painel do admin. Quem é admin fica na tabela "admins" do Supabase, e as
 * funções do banco (supabase/schema.sql) só respondem para essas pessoas.
 * Aqui no app a checagem só decide o que mostrar: a proteção de verdade é a do banco.
 */

/** Uma conta, do jeito que a função admin_contas() devolve. Nada dos gastos da pessoa. */
export interface AdminConta {
  email: string
  criada_em: string
  ultimo_login: string | null
  ultimo_uso: string | null
  tamanho_bytes: number | null
}

// Guarda a resposta por conta, para não perguntar ao banco a cada troca de página
const cache = new Map<string, boolean>()

/** true se a pessoa logada é admin, null enquanto ainda pergunta ao banco. No modo demonstração, sempre false. */
export function useIsAdmin(): boolean | null {
  const { user, guest } = useAuth()
  const id = !guest && supabase && user ? user.id : null
  const [resposta, setResposta] = useState<{ id: string; admin: boolean } | null>(null)

  useEffect(() => {
    if (!id || !supabase || cache.has(id)) return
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

  if (!id) return false
  return cache.get(id) ?? (resposta?.id === id ? resposta.admin : null)
}

/** Busca as contas e o tamanho do banco. Lança erro se a pessoa não for admin. */
export async function loadAdminData(): Promise<{ contas: AdminConta[]; bancoBytes: number }> {
  if (!supabase) throw new Error('Supabase não configurado')
  const [contas, banco] = await Promise.all([supabase.rpc('admin_contas'), supabase.rpc('admin_tamanho_banco')])
  if (contas.error) throw contas.error
  if (banco.error) throw banco.error
  return { contas: (contas.data ?? []) as AdminConta[], bancoBytes: Number(banco.data) || 0 }
}
