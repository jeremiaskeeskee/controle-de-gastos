import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { prepareSignOut, supabase } from './cloud'

interface Auth {
  /** ainda verificando se já existe uma sessão salva */
  loading: boolean
  user: User | null
  /** a pessoa abriu o link de "esqueci minha senha" e precisa definir uma nova */
  recovering: boolean
  finishRecovery: () => void
  /** modo demonstração: dados de exemplo, sem conta e sem salvar nada */
  guest: boolean
  startGuest: () => void
  exitGuest: () => void
  signOut: () => Promise<void>
}

const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(!!supabase)
  const [recovering, setRecovering] = useState(false)
  // Link de demonstração (…/?demo) abre direto no exemplo, sem login
  const [guest, setGuest] = useState(() => new URLSearchParams(location.search).has('demo'))

  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      // Remove o ?code=… do endereço depois que o login com Google/e-mail foi concluído
      if (s && location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash)
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<Auth>(
    () => ({
      loading,
      user: session?.user ?? null,
      recovering,
      finishRecovery: () => setRecovering(false),
      guest,
      startGuest: () => setGuest(true),
      exitGuest: () => {
        setGuest(false)
        if (location.search.includes('demo')) history.replaceState(null, '', location.pathname + location.hash)
      },
      signOut: async () => {
        await prepareSignOut()
        await supabase?.auth.signOut()
      },
    }),
    [loading, session, recovering, guest],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const a = useContext(Ctx)
  if (!a) throw new Error('useAuth fora do AuthProvider')
  return a
}

