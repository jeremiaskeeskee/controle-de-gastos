import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, Eye, EyeOff, Loader2, Mail } from 'lucide-react'
import { appUrl, authErrorMessage, supabase } from '../lib/cloud'
import { useAuth } from '../lib/auth'
import { Showcase } from './Showcase'
import { cx } from '../lib/cx'

type Mode = 'signin' | 'signup' | 'forgot'

/**
 * Moldura das telas de acesso: fundo do caderno + cartão.
 * Com `aside`, vira tela dividida: apresentação do app à esquerda e o cartão à direita
 * (no celular, a apresentação fica em cima).
 */
export function AuthFrame({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  const card = <div className="anim-rise w-full max-w-[400px] rounded-2xl bg-pop p-7 shadow-pop sm:p-8">{children}</div>
  if (!aside)
    return (
      <div className="flex min-h-full items-center justify-center overflow-y-auto px-5 py-10" style={{ background: 'var(--cover)' }}>
        {card}
      </div>
    )
  return (
    <div className="h-full overflow-y-auto" style={{ background: 'var(--cover)' }}>
      <div className="mx-auto grid min-h-full w-full max-w-[1200px] items-center gap-10 px-5 py-8 sm:px-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16 lg:py-8">
        <div className="anim-rise">{aside}</div>
        <div id="entrar" className="flex scroll-mt-4 justify-center lg:block">
          {card}
        </div>
      </div>
    </div>
  )
}

function Brand({ subtitle }: { subtitle: string }) {
  return (
    <div className="text-center">
      <img src="./favicon.svg" alt="" className="mx-auto size-12" />
      <h1 className="mt-3 text-2xl font-bold tracking-tight">Caderno</h1>
      <p className="mt-1 text-sm text-ink-2">{subtitle}</p>
    </div>
  )
}

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" className="size-[18px]" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)

const input = 'ghost-input rounded-lg border border-line-2 bg-page px-3 py-2.5 text-[15px] focus:border-accent'

export function Login() {
  const { startGuest } = useAuth()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState<'google' | 'email' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)

  const google = async () => {
    if (!supabase) return
    setError(null)
    setBusy('google')
    const { error: err } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: appUrl(), queryParams: { prompt: 'select_account' } } })
    // Em caso de sucesso o navegador vai para o Google; só voltamos aqui se der erro
    if (err) {
      setError(authErrorMessage(err))
      setBusy(null)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setError(null)
    setBusy('email')
    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (err) throw err
      } else if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: appUrl() } })
        if (err) throw err
        // Com confirmação de e-mail ligada, a conta só entra depois do clique no link
        if (!data.session) setSent(`Enviamos um link de confirmação para ${email.trim()}. Abra o e-mail e clique no link para ativar sua conta.`)
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() })
        if (err) throw err
        setSent(`Se existir uma conta com ${email.trim()}, você vai receber um link para criar uma nova senha.`)
      }
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const switchTo = (m: Mode) => {
    setMode(m)
    setError(null)
    setSent(null)
  }

  if (sent)
    return (
      <AuthFrame>
        <div className="text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Mail size={22} />
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight">Confira seu e-mail</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">{sent}</p>
          <p className="mt-2 text-xs text-ink-3">Não chegou? Olhe a caixa de spam.</p>
          <button onClick={() => switchTo('signin')} className="mt-6 h-10 w-full rounded-lg border border-line-2 text-sm font-medium hover:bg-hover">
            Voltar para o login
          </button>
        </div>
      </AuthFrame>
    )

  return (
    <AuthFrame aside={<Showcase />}>
      <div>
        <h2 className="text-xl font-bold tracking-tight">{mode === 'signup' ? 'Crie sua conta grátis' : mode === 'forgot' ? 'Esqueceu a senha?' : 'Entrar no seu caderno'}</h2>
        <p className="mt-1 text-sm text-ink-2">
          {mode === 'signup' ? 'Leva menos de um minuto e é grátis.' : mode === 'forgot' ? 'Vamos criar uma nova senha.' : 'Seus dados ficam salvos e sincronizados entre celular e computador.'}
        </p>
      </div>

      {mode !== 'forgot' && (
        <>
          <button
            onClick={google}
            disabled={!!busy}
            className="mt-7 flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-line-2 bg-page text-[15px] font-medium hover:bg-hover disabled:opacity-60"
          >
            {busy === 'google' ? <Loader2 size={18} className="animate-spin" /> : <GoogleIcon />}
            Continuar com Google
          </button>
          <div className="my-5 flex items-center gap-3 text-xs text-ink-3">
            <span className="h-px flex-1 bg-line" /> ou com e-mail <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form onSubmit={submit} className={cx('space-y-3', mode === 'forgot' && 'mt-7')}>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-ink-2">E-mail</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" className={input} />
        </label>
        {mode !== 'forgot' && (
          <label className="block">
            <span className="mb-1 flex items-center justify-between text-xs font-medium text-ink-2">
              Senha
              {mode === 'signin' && (
                <button type="button" onClick={() => switchTo('forgot')} className="font-normal text-accent hover:underline">
                  Esqueci minha senha
                </button>
              )}
            </span>
            <span className="relative block">
              <input
                type={show ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'Pelo menos 6 caracteres' : '••••••••'}
                className={cx(input, 'pr-10')}
              />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-ink-3 hover:text-ink" aria-label={show ? 'Esconder senha' : 'Mostrar senha'}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
        )}

        {error && (
          <p role="alert" className="anim-fade rounded-lg px-3 py-2 text-sm" style={{ background: 'var(--tag-red-bg)', color: 'var(--tag-red-fg)' }}>
            {error}
          </p>
        )}

        <button type="submit" disabled={!!busy} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent text-[15px] font-medium text-white hover:brightness-110 disabled:opacity-60">
          {busy === 'email' && <Loader2 size={17} className="animate-spin" />}
          {mode === 'signin' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-2">
        {mode === 'signin' && (
          <>
            Ainda não tem conta?{' '}
            <button onClick={() => switchTo('signup')} className="font-medium text-accent hover:underline">
              Criar conta
            </button>
          </>
        )}
        {mode === 'signup' && (
          <>
            Já tem conta?{' '}
            <button onClick={() => switchTo('signin')} className="font-medium text-accent hover:underline">
              Entrar
            </button>
          </>
        )}
        {mode === 'forgot' && (
          <button onClick={() => switchTo('signin')} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
            <ArrowLeft size={14} /> Voltar para o login
          </button>
        )}
      </p>

      <div className="mt-6 border-t border-line pt-5 text-center">
        <button onClick={startGuest} className="h-10 w-full rounded-lg border border-line-2 text-sm font-medium hover:bg-hover">
          👀 Ver demonstração sem criar conta
        </button>
        <p className="mt-1.5 text-xs text-ink-3">Com dados de exemplo. Nada é salvo.</p>
        <a href="./privacidade.html" className="mt-4 inline-block text-xs text-ink-3 hover:text-ink hover:underline">
          Política de privacidade
        </a>
      </div>
    </AuthFrame>
  )
}

/** Depois de clicar no link de "esqueci minha senha" */
export function NewPassword() {
  const { finishRecovery } = useAuth()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    const { error: err } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (err) setError(authErrorMessage(err))
    else finishRecovery()
  }

  return (
    <AuthFrame>
      <Brand subtitle="Escolha uma nova senha para sua conta." />
      <form onSubmit={submit} className="mt-7 space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-ink-2">Nova senha</span>
          <input type="password" required minLength={6} autoFocus autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Pelo menos 6 caracteres" className={input} />
        </label>
        {error && (
          <p role="alert" className="rounded-lg px-3 py-2 text-sm" style={{ background: 'var(--tag-red-bg)', color: 'var(--tag-red-fg)' }}>
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent text-[15px] font-medium text-white hover:brightness-110 disabled:opacity-60">
          {busy && <Loader2 size={17} className="animate-spin" />}
          Salvar nova senha
        </button>
      </form>
    </AuthFrame>
  )
}

/** Projeto ainda sem as chaves do Supabase (.env.local) */
export function NotConfigured() {
  const { startGuest } = useAuth()
  return (
    <AuthFrame>
      <Brand subtitle="O login ainda não foi configurado." />
      <p className="mt-5 text-sm leading-relaxed text-ink-2">
        Crie o arquivo <code className="rounded bg-hover px-1">.env.local</code> com <code className="rounded bg-hover px-1">VITE_SUPABASE_URL</code> e{' '}
        <code className="rounded bg-hover px-1">VITE_SUPABASE_ANON_KEY</code> (veja o <code className="rounded bg-hover px-1">.env.example</code>) e reinicie o servidor.
      </p>
      <button onClick={startGuest} className="mt-6 h-10 w-full rounded-lg border border-line-2 text-sm font-medium hover:bg-hover">
        Abrir a demonstração
      </button>
    </AuthFrame>
  )
}

export function Splash({ label = 'Abrindo seu caderno…' }: { label?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-ink-3" role="status">
      <img src="./favicon.svg" alt="" className="size-10 animate-pulse" />
      {label}
    </div>
  )
}
