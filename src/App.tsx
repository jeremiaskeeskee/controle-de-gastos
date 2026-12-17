import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Menu } from 'lucide-react'
import { StoreProvider, useStore } from './lib/store'
import { AuthProvider, useAuth } from './lib/auth'
import { useBillNotifications } from './lib/notify'
import { supabase } from './lib/cloud'
import { sampleState } from './lib/seed'
import { CloudApp } from './components/CloudApp'
import { Login, NewPassword, NotConfigured, Splash } from './components/Login'
import { UICtx, type QuickPreset, type UI } from './lib/ui-context'
import type { PageId } from './lib/types'
import { currentMonth } from './lib/format'
import { useMediaQuery } from './lib/hooks'
import { Sidebar } from './components/Sidebar'
import { TxPeek } from './components/TxPeek'
import { QuickAdd } from './components/QuickAdd'
import { MonthSwitcher } from './components/MonthSwitcher'
import { FeedbackProvider } from './components/feedback'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Welcome, DemoBanner } from './components/Welcome'
import { cx } from './lib/cx'
import { Transactions } from './pages/Transactions'
import { Categories } from './pages/Categories'
import { Budgets } from './pages/Budgets'
import { Goals } from './pages/Goals'
import { SettingsPage } from './pages/Settings'
import { RecurringPage } from './pages/Recurring'
import { Accounts } from './pages/Accounts'
import { Help } from './pages/Help'
import { Plans } from './pages/Plans'
import { Admin } from './pages/Admin'
import { AcessoEncerrado } from './pages/AcessoEncerrado'
import { AcessoProvider, useAcesso } from './components/AcessoProvider'

// Páginas com gráficos carregam a biblioteca de gráficos só quando abertas
const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })))
const Report = lazy(() => import('./pages/Report').then((m) => ({ default: m.Report })))

const TITLES: Record<PageId, [string, string]> = {
  home: ['🏡', 'Visão geral'],
  transactions: ['🧾', 'Transações'],
  recurring: ['🔁', 'Contas fixas'],
  accounts: ['🏦', 'Contas'],
  budgets: ['🎯', 'Orçamentos'],
  categories: ['🏷️', 'Categorias'],
  goals: ['🌱', 'Metas'],
  report: ['📊', 'Relatório anual'],
  settings: ['⚙️', 'Configurações'],
  help: ['🙋', 'Ajuda'],
  plans: ['✨', 'Planos'],
  admin: ['🛡️', 'Painel do admin'],
}
const PAGE_IDS = Object.keys(TITLES) as PageId[]
/** Páginas que dependem do mês selecionado no topo */
const MONTHLY: PageId[] = ['home', 'transactions', 'budgets', 'goals']

const readHash = (): { page: PageId; category: string | null; account: string | null } => {
  const [p, q] = location.hash.replace('#/', '').split('?')
  const page = PAGE_IDS.includes(p as PageId) ? (p as PageId) : 'home'
  const params = new URLSearchParams(q)
  return { page, category: params.get('categoria'), account: params.get('conta') }
}

function Shell() {
  const { state, setSettings, catById, onboarding } = useStore()
  const { guest } = useAuth()
  const { acesso, admin } = useAcesso()
  const demoMode = guest || !supabase
  // Lembretes de contas a vencer (desligados no modo demonstração)
  useBillNotifications(state, state.settings.reminders && !demoMode && !state.settings.demo)
  const [{ page, category, account }, setRoute] = useState(readHash)
  const [month, setMonth] = useState(currentMonth())
  const [peek, setPeek] = useState<string | null>(null)
  const [quick, setQuick] = useState<{ open: boolean; preset?: QuickPreset }>({ open: false })

  // No computador a barra lateral lembra se estava aberta; no celular ela é uma gaveta que abre por cima
  const isMobile = useMediaQuery('(max-width: 899px)')
  const [mobileNav, setMobileNav] = useState(false)
  const sidebarOpen = isMobile ? mobileNav : state.settings.sidebarOpen
  const setSidebar = useCallback((open: boolean) => (isMobile ? setMobileNav(open) : setSettings({ sidebarOpen: open })), [isMobile, setSettings])

  useEffect(() => {
    const onHash = () => {
      setRoute(readHash())
      setPeek(null)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = useCallback((p: PageId, opts?: { category?: string | null; account?: string | null }) => {
    const params = new URLSearchParams()
    if (opts?.category) params.set('categoria', opts.category)
    if (opts?.account) params.set('conta', opts.account)
    const q = params.toString()
    location.hash = `/${p}${q ? `?${q}` : ''}`
    setPeek(null)
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [])

  const ui = useMemo<UI>(
    () => ({
      page,
      go,
      month,
      setMonth,
      categoryFilter: category,
      setCategoryFilter: (id) => go('transactions', { category: id }),
      accountFilter: account,
      openTx: setPeek,
      quickAdd: (preset) => setQuick({ open: true, preset }),
    }),
    [page, go, month, category, account],
  )

  // Atalhos de teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault()
        setSidebar(!sidebarOpen)
        return
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || onboarding) return
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        setQuick({ open: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setSidebar, sidebarOpen, onboarding])

  const [, title] = TITLES[page]
  const catCrumb = page === 'transactions' && category ? catById.get(category) : null

  useEffect(() => {
    document.title = `${catCrumb ? catCrumb.name : title} · Caderno`
  }, [title, catCrumb])

  if (onboarding) return <Welcome />

  // Teste grátis acabou e não tem plano: mostra os planos no lugar do app (a Ajuda continua aberta)
  if (acesso.tipo === 'encerrado' && admin === false && page !== 'help')
    return (
      <UICtx.Provider value={ui}>
        <AcessoEncerrado />
      </UICtx.Provider>
    )

  return (
    <UICtx.Provider value={ui}>
      <div className="flex h-full overflow-hidden">
        {/* Barra lateral */}
        <div
          className={cx(
            'z-30 h-full shrink-0 overflow-hidden border-r border-line transition-[width,transform] duration-200 max-[899px]:fixed max-[899px]:shadow-pop',
            sidebarOpen ? 'w-[248px]' : 'w-0 border-r-0 max-[899px]:-translate-x-full',
          )}
        >
          <Sidebar onClose={() => setSidebar(false)} onNavigate={() => isMobile && setMobileNav(false)} />
        </div>
        {isMobile && sidebarOpen && <div className="anim-fade fixed inset-0 z-20 bg-black/25" onClick={() => setMobileNav(false)} />}

        {/* Conteúdo */}
        <div className="flex min-w-0 flex-1 flex-col">
          {(demoMode || state.settings.demo) && <DemoBanner />}
          <header className="flex h-11 shrink-0 items-center gap-1 px-3">
            {!sidebarOpen && (
              <button onClick={() => setSidebar(true)} className="rounded p-1 text-ink-2 hover:bg-hover" aria-label="Abrir barra lateral" title="Abrir barra lateral (Ctrl+\)">
                <Menu size={18} />
              </button>
            )}
            <nav className="flex min-w-0 items-center gap-1 text-sm text-ink-2" aria-label="Você está em">
              <button onClick={() => go(page)} className="flex min-w-0 items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-hover">
                <span className="truncate text-ink">{title}</span>
              </button>
              {catCrumb && (
                <>
                  <span className="text-ink-3">/</span>
                  <span className="flex min-w-0 items-center gap-1.5 rounded px-1.5 py-0.5 text-ink">
                    <span>{catCrumb.emoji}</span>
                    <span className="truncate">{catCrumb.name}</span>
                  </span>
                </>
              )}
            </nav>
            <div className="ml-auto shrink-0">{MONTHLY.includes(page) && <MonthSwitcher />}</div>
          </header>

          <main className="flex-1 overflow-y-auto">
            <div key={page + (category ?? '')} className="pb-32">
              <Suspense fallback={<PageLoading />}>
                {page === 'home' && <Home />}
                {page === 'transactions' && <Transactions />}
                {page === 'recurring' && <RecurringPage />}
                {page === 'accounts' && <Accounts />}
                {page === 'categories' && <Categories />}
                {page === 'budgets' && <Budgets />}
                {page === 'goals' && <Goals />}
                {page === 'report' && <Report />}
                {page === 'settings' && <SettingsPage />}
                {page === 'help' && <Help />}
                {page === 'plans' && <Plans />}
                {page === 'admin' && <Admin />}
              </Suspense>
            </div>
          </main>
        </div>
      </div>

      {peek && <TxPeek id={peek} />}
      <QuickAdd open={quick.open} preset={quick.preset} onClose={() => setQuick({ open: false })} />
    </UICtx.Provider>
  )
}

const PageLoading = () => (
  <div className="mx-auto mt-24 flex w-full max-w-[1100px] items-center gap-2 px-10 text-sm text-ink-3" role="status">
    <span className="size-3 animate-pulse rounded-full bg-accent/60" /> Carregando…
  </div>
)

/** Decide o que mostrar: login, demonstração ou o caderno da conta */
function Gate() {
  const { loading, user, guest, recovering } = useAuth()
  // Demonstração: dados de exemplo só em memória, nada é salvo.
  // Site publicado sem login configurado também abre direto aqui (em desenvolvimento aparece o aviso de configuração).
  if ((guest && !user) || (!supabase && import.meta.env.PROD))
    return (
      <StoreProvider key="demo" initial={sampleState()}>
        <Shell />
      </StoreProvider>
    )
  if (!supabase) return <NotConfigured />
  if (loading) return <Splash label="Carregando…" />
  if (recovering) return <NewPassword />
  if (!user) return <Login />
  return (
    <CloudApp key={user.id} user={user}>
      <Shell />
    </CloudApp>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <FeedbackProvider>
        <AuthProvider>
          <AcessoProvider>
            <Gate />
          </AcessoProvider>
        </AuthProvider>
      </FeedbackProvider>
    </ErrorBoundary>
  )
}
