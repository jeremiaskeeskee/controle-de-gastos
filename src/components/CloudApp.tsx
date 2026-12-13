import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { RefreshCw } from 'lucide-react'
import type { AppState } from '../lib/types'
import { StoreProvider, useStore } from '../lib/store'
import { emptyState } from '../lib/seed'
import { LEGACY_KEY, createSaver, decideStart, displayName, fetchRemote, readLegacy, readLocal, syncStatus, type Saver } from '../lib/cloud'
import { useAuth } from '../lib/auth'
import { useFeedback } from './feedback'
import { AuthFrame, Splash } from './Login'

type Phase = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; initial: AppState; onboarding: boolean; syncedAt: string; upload: boolean; migrated: boolean }

/** Carrega o caderno da conta, mantém tudo salvo na nuvem e mostra o app */
export function CloudApp({ user, children }: { user: User; children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    const local = readLocal(user.id)
    fetchRemote(user.id)
      .then((remote) => {
        if (!alive) return
        const d = decideStart(remote, local, readLegacy())
        const never = new Date(0).toISOString()
        if (d.use === 'remote') setPhase({ kind: 'ready', initial: d.data, onboarding: false, syncedAt: d.updatedAt, upload: false, migrated: false })
        else if (d.use === 'local') setPhase({ kind: 'ready', initial: d.data, onboarding: false, syncedAt: remote?.updatedAt ?? never, upload: d.upload, migrated: false })
        else if (d.use === 'legacy') setPhase({ kind: 'ready', initial: { ...d.data, settings: { ...d.data.settings, name: d.data.settings.name || displayName(user) } }, onboarding: false, syncedAt: never, upload: true, migrated: true })
        else setPhase({ kind: 'ready', initial: { ...emptyState(), settings: { ...emptyState().settings, name: displayName(user) } }, onboarding: true, syncedAt: never, upload: false, migrated: false })
      })
      .catch(() => {
        if (!alive) return
        // Sem internet: abre com a cópia deste navegador, e envia quando a conexão voltar
        if (local) {
          setPhase({ kind: 'ready', initial: local.data, onboarding: false, syncedAt: local.updatedAt, upload: local.dirty, migrated: false })
          syncStatus.set('offline')
        } else setPhase({ kind: 'error' })
      })
    return () => {
      alive = false
    }
  }, [user, attempt])

  if (phase.kind === 'loading') return <Splash />
  if (phase.kind === 'error') return <LoadError onRetry={() => (setPhase({ kind: 'loading' }), setAttempt((a) => a + 1))} />

  return (
    <Synced key={user.id} userId={user.id} phase={phase}>
      {children}
    </Synced>
  )
}

function Synced({ userId, phase, children }: { userId: string; phase: Extract<Phase, { kind: 'ready' }>; children: ReactNode }) {
  const [saver] = useState(() => createSaver(userId, phase.syncedAt))
  useEffect(() => saver.start(), [saver])
  const onChange = useCallback((s: AppState) => saver.schedule(s), [saver])

  return (
    <StoreProvider initial={phase.initial} onboarding={phase.onboarding} onChange={onChange}>
      <SyncEffects saver={saver} upload={phase.upload} migrated={phase.migrated} />
      {children}
    </StoreProvider>
  )
}

/** Efeitos que precisam do estado: envio inicial e atualização ao voltar para a aba */
function SyncEffects({ saver, upload, migrated }: { saver: Saver; upload: boolean; migrated: boolean }) {
  const { state, replace } = useStore()
  const { user } = useAuth()
  const { toast } = useFeedback()
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  // Dados que ainda não estão na nuvem (antigos deste navegador ou editados offline) sobem ao abrir
  useEffect(() => {
    if (!upload) return
    saver.schedule(stateRef.current)
    void saver.flush().then((ok) => {
      if (ok && migrated) {
        try {
          // Os dados antigos agora moram na conta; renomeia para não importar de novo em outra conta
          localStorage.setItem(`${LEGACY_KEY}-enviado`, localStorage.getItem(LEGACY_KEY) ?? '')
          localStorage.removeItem(LEGACY_KEY)
        } catch {
          /* ignora */
        }
        toast('Trouxemos para sua conta os dados que estavam neste navegador.', { tone: 'success' })
      }
    })
  }, [saver, upload, migrated, toast])

  // Voltou para a aba: se outro aparelho salvou algo mais novo, atualiza a tela
  useEffect(() => {
    if (!user) return
    const check = async () => {
      if (document.visibilityState !== 'visible' || saver.hasPending()) return
      try {
        const remote = await fetchRemote(user.id)
        if (remote && remote.updatedAt > saver.lastSyncedAt() && !saver.hasPending()) {
          saver.adopt(remote.data, remote.updatedAt)
          replace(remote.data)
        }
      } catch {
        /* sem internet: tenta na próxima vez */
      }
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [user, saver, replace])

  return null
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  const { signOut } = useAuth()
  return (
    <AuthFrame>
      <div className="text-center">
        <div className="text-4xl">📡</div>
        <h1 className="mt-3 text-xl font-bold tracking-tight">Não conseguimos abrir seu caderno</h1>
        <p className="mt-2 text-sm text-ink-2">Verifique sua conexão com a internet e tente de novo.</p>
        <button onClick={onRetry} className="mt-6 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent text-sm font-medium text-white hover:brightness-110">
          <RefreshCw size={15} /> Tentar de novo
        </button>
        <button onClick={() => void signOut()} className="mt-2 h-10 w-full rounded-lg text-sm text-ink-2 hover:bg-hover">
          Sair da conta
        </button>
      </div>
    </AuthFrame>
  )
}
