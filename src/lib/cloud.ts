import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import type { AppState } from './types'
import { sanitizeState } from './sanitize'

/* Nuvem (Supabase): login e o caderno de cada pessoa, guardado como um único JSON por conta.
   Uma cópia fica no navegador para abrir rápido e continuar funcionando sem internet. */

// Aceita os nomes do .env.local (VITE_*) e os que a integração Supabase da Vercel cria (NEXT_PUBLIC_*).
const env = import.meta.env
const url = (env.VITE_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL) as string | undefined
const key = (env.VITE_SUPABASE_ANON_KEY ??
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) as string | undefined

/** null quando o projeto ainda não foi configurado (.env.local) */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          // PKCE devolve o login como ?code=… (e não no #), o que não briga com as rotas do app (#/transacoes)
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null

/** URL para onde o Google/e-mail devolvem a pessoa depois do login (funciona em qualquer domínio e no Live Server) */
export const appUrl = () => location.origin + location.pathname

/* ---------------- Cópia local ---------------- */

export interface LocalCopy {
  data: AppState
  /** momento da última alteração local */
  updatedAt: string
  /** true enquanto há alterações que ainda não chegaram à nuvem */
  dirty: boolean
}

const cacheKey = (userId: string) => `caderno:conta:${userId}`
/** Dados da versão antiga (sem login), salvos só no navegador */
export const LEGACY_KEY = 'caderno:v1'

export function readLocal(userId: string): LocalCopy | null {
  try {
    const raw = localStorage.getItem(cacheKey(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<LocalCopy>
    const data = sanitizeState(parsed.data)
    if (!data || typeof parsed.updatedAt !== 'string') return null
    return { data, updatedAt: parsed.updatedAt, dirty: !!parsed.dirty }
  } catch {
    return null
  }
}

export function writeLocal(userId: string, copy: LocalCopy) {
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(copy))
  } catch {
    /* armazenamento cheio/bloqueado: a nuvem continua sendo a fonte principal */
  }
}

export function readLegacy(): AppState | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY)
    return raw ? sanitizeState(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

/* ---------------- Nuvem ---------------- */

export interface RemoteCopy {
  data: AppState
  updatedAt: string
}

export async function fetchRemote(userId: string): Promise<RemoteCopy | null> {
  if (!supabase) throw new Error('Supabase não configurado')
  const { data, error } = await supabase.from('cadernos').select('data, updated_at').eq('user_id', userId).maybeSingle()
  if (error) throw error
  if (!data) return null
  const clean = sanitizeState(data.data)
  return clean ? { data: clean, updatedAt: data.updated_at as string } : null
}

export async function pushRemote(userId: string, state: AppState, updatedAt: string) {
  if (!supabase) throw new Error('Supabase não configurado')
  const { error } = await supabase.from('cadernos').upsert({ user_id: userId, data: state, updated_at: updatedAt })
  if (error) throw error
}

/* ---------------- Qual versão usar ao abrir ---------------- */

export type StartDecision =
  | { use: 'remote'; data: AppState; updatedAt: string }
  | { use: 'local'; data: AppState; updatedAt: string; upload: boolean }
  | { use: 'legacy'; data: AppState }
  | { use: 'new' }

/**
 * Decide com qual versão do caderno começar (função pura, testada).
 * - Alterações locais ainda não enviadas e mais novas que a nuvem vencem (ex.: editou offline).
 * - Senão, a nuvem é a verdade.
 * - Conta nova sem nada na nuvem: aproveita os dados antigos deste navegador, se houver.
 */
export function decideStart(remote: RemoteCopy | null, local: LocalCopy | null, legacy: AppState | null): StartDecision {
  if (local?.dirty && (!remote || local.updatedAt > remote.updatedAt)) return { use: 'local', data: local.data, updatedAt: local.updatedAt, upload: true }
  if (remote) return { use: 'remote', data: remote.data, updatedAt: remote.updatedAt }
  if (local) return { use: 'local', data: local.data, updatedAt: local.updatedAt, upload: true }
  if (legacy && (legacy.transactions.length || legacy.goals.length)) return { use: 'legacy', data: legacy }
  return { use: 'new' }
}

/* ---------------- Status da sincronização (para mostrar na tela) ---------------- */

export type SyncStatus = 'saved' | 'saving' | 'offline' | 'error'
let status: SyncStatus = 'saved'
const listeners = new Set<() => void>()
export const syncStatus = {
  get: () => status,
  set: (s: SyncStatus) => {
    if (s === status) return
    status = s
    listeners.forEach((l) => l())
  },
  subscribe: (l: () => void) => {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

/** Mensagens de erro do Supabase em português */
export function authErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  const map: [RegExp, string][] = [
    [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/email not confirmed/i, 'Confirme seu e-mail antes de entrar. Veja a mensagem que enviamos para sua caixa de entrada.'],
    [/user already registered/i, 'Já existe uma conta com este e-mail. Tente entrar.'],
    [/password should be at least/i, 'A senha precisa ter pelo menos 6 caracteres.'],
    [/weak.?password|password.*(weak|known)/i, 'Essa senha é fraca demais. Use letras, números e símbolos.'],
    [/unable to validate email|invalid.*email/i, 'Esse e-mail não parece válido.'],
    [/rate limit|too many/i, 'Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.'],
    [/provider is not enabled|unsupported provider/i, 'O login com Google ainda não foi ativado no Supabase.'],
    [/failed to fetch|network/i, 'Sem conexão com a internet. Verifique sua rede e tente de novo.'],
  ]
  return map.find(([re]) => re.test(msg))?.[1] ?? 'Algo deu errado. Tente de novo em instantes.'
}

/** Nome para exibir: nome do Google, ou a parte antes do @ do e-mail */
export const displayName = (u: User | null) =>
  (u?.user_metadata?.full_name as string | undefined) || (u?.user_metadata?.name as string | undefined) || u?.email?.split('@')[0] || ''

/* ---------------- Salvamento automático ---------------- */

export interface Saver {
  /** registra uma mudança: cópia local na hora, envio à nuvem logo em seguida */
  schedule: (state: AppState) => void
  /** envia agora o que estiver pendente (ex.: antes de sair da conta) */
  flush: () => Promise<boolean>
  /** marca um estado como já sincronizado (veio da nuvem), para não reenviá-lo */
  adopt: (state: AppState, updatedAt: string) => void
  hasPending: () => boolean
  lastSyncedAt: () => string
  /** liga o reenvio automático quando a internet volta; devolve a função que desliga */
  start: () => () => void
}

let active: { userId: string; saver: Saver } | null = null
/** Sair da conta: envia o que faltar e apaga a cópia local (computador compartilhado não fica com seus dados) */
export async function prepareSignOut() {
  if (!active) return
  await active.saver.flush()
  if (!active.saver.hasPending()) {
    try {
      localStorage.removeItem(cacheKey(active.userId))
    } catch {
      /* nada a fazer */
    }
  }
}

export function createSaver(userId: string, syncedAt: string, delay = 1200): Saver {
  let pending: { state: AppState; updatedAt: string } | null = null
  let lastSynced = syncedAt
  let ignore: AppState | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let inflight: Promise<boolean> | null = null

  const send = async (): Promise<boolean> => {
    if (inflight) await inflight
    if (!pending) return true
    const job = pending
    syncStatus.set('saving')
    inflight = pushRemote(userId, job.state, job.updatedAt)
      .then(() => {
        lastSynced = job.updatedAt
        if (pending === job) {
          pending = null
          writeLocal(userId, { data: job.state, updatedAt: job.updatedAt, dirty: false })
          syncStatus.set('saved')
        }
        return true
      })
      .catch(() => {
        syncStatus.set(navigator.onLine ? 'error' : 'offline')
        clearTimeout(retry)
        retry = setTimeout(() => void send(), 15000)
        return false
      })
      .finally(() => {
        inflight = null
      })
    const ok = await inflight
    // Chegou outra mudança enquanto enviava: manda também
    if (ok && pending && pending !== job) return send()
    return ok
  }

  const onOnline = () => void send()

  const saver: Saver = {
    schedule: (state) => {
      if (state === ignore) return
      const updatedAt = new Date().toISOString()
      pending = { state, updatedAt }
      writeLocal(userId, { data: state, updatedAt, dirty: true })
      syncStatus.set('saving')
      clearTimeout(timer)
      timer = setTimeout(() => void send(), delay)
    },
    flush: () => {
      clearTimeout(timer)
      return send()
    },
    adopt: (state, updatedAt) => {
      ignore = state
      lastSynced = updatedAt
      writeLocal(userId, { data: state, updatedAt, dirty: false })
    },
    hasPending: () => !!pending,
    lastSyncedAt: () => lastSynced,
    start: () => {
      window.addEventListener('online', onOnline)
      active = { userId, saver }
      return () => {
        window.removeEventListener('online', onOnline)
        clearTimeout(retry)
        if (active?.saver === saver) active = null
      }
    },
  }
  return saver
}
