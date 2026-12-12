import { useCallback, useEffect, useMemo, useState } from 'react'
import { Menu } from 'lucide-react'
import { StoreProvider, useStore } from './lib/store'
import { UICtx, type UI } from './lib/ui-context'
import type { PageId, TxType } from './lib/types'
import { currentMonth } from './lib/format'
import { Sidebar } from './components/Sidebar'
import { TxPeek } from './components/TxPeek'
import { QuickAdd } from './components/QuickAdd'
import { MonthSwitcher } from './components/MonthSwitcher'
import { cx } from './components/ui'
import { Home } from './pages/Home'
import { Transactions } from './pages/Transactions'
import { Categories } from './pages/Categories'
import { Budgets } from './pages/Budgets'
import { Goals } from './pages/Goals'
import { SettingsPage } from './pages/Settings'

const PAGE_IDS: PageId[] = ['home', 'transactions', 'categories', 'budgets', 'goals', 'settings']
const TITLES: Record<PageId, [string, string]> = {
  home: ['🏡', 'Visão geral'],
  transactions: ['🧾', 'Transações'],
  categories: ['🏷️', 'Categorias'],
  budgets: ['🎯', 'Orçamentos'],
  goals: ['🌱', 'Metas'],
  settings: ['⚙️', 'Configurações'],
}

const readHash = (): { page: PageId; category: string | null } => {
  const [p, q] = location.hash.replace('#/', '').split('?')
  const page = PAGE_IDS.includes(p as PageId) ? (p as PageId) : 'home'
  const category = new URLSearchParams(q).get('categoria')
  return { page, category }
}

function Shell() {
  const { state, setSettings, catById } = useStore()
  const [{ page, category }, setRoute] = useState(readHash)
  const [month, setMonth] = useState(currentMonth())
  const [peek, setPeek] = useState<string | null>(null)
  const [quick, setQuick] = useState<{ open: boolean; preset?: { type?: TxType; categoryId?: string } }>({ open: false })
  const sidebarOpen = state.settings.sidebarOpen

  useEffect(() => {
    const onHash = () => setRoute(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Em telas pequenas, a sidebar começa fechada
  useEffect(() => {
    if (window.innerWidth < 900 && state.settings.sidebarOpen) setSettings({ sidebarOpen: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const go = useCallback((p: PageId, opts?: { category?: string | null }) => {
    const cat = opts?.category ?? null
    location.hash = `/${p}${cat ? `?categoria=${cat}` : ''}`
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
      openTx: setPeek,
      quickAdd: (preset) => setQuick({ open: true, preset }),
    }),
    [page, go, month, category],
  )

  // Atalhos de teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault()
        setSettings({ sidebarOpen: !state.settings.sidebarOpen })
        return
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        setQuick({ open: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setSettings, state.settings.sidebarOpen])

  const [icon, title] = TITLES[page]
  const catCrumb = page === 'transactions' && category ? catById.get(category) : null

  useEffect(() => {
    document.title = `${catCrumb ? catCrumb.name : title} · Caderno`
  }, [title, catCrumb])

  return (
    <UICtx.Provider value={ui}>
      <div className="flex h-full overflow-hidden">
        {/* Sidebar */}
        <div
          className={cx(
            'z-30 h-full shrink-0 overflow-hidden border-r border-line transition-[width,transform] duration-200 max-[899px]:fixed max-[899px]:shadow-pop',
            sidebarOpen ? 'w-[248px]' : 'w-0 border-r-0 max-[899px]:-translate-x-full',
          )}
        >
          <Sidebar onClose={() => setSettings({ sidebarOpen: false })} />
        </div>
        {sidebarOpen && <div className="fixed inset-0 z-20 bg-black/20 min-[900px]:hidden" onClick={() => setSettings({ sidebarOpen: false })} />}

        {/* Conteúdo */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-11 shrink-0 items-center gap-1 px-3">
            {!sidebarOpen && (
              <button onClick={() => setSettings({ sidebarOpen: true })} className="rounded p-1 text-ink-2 hover:bg-hover" aria-label="Abrir barra lateral" title="Abrir barra lateral (Ctrl+\)">
                <Menu size={18} />
              </button>
            )}
            <nav className="flex min-w-0 items-center gap-1 text-sm text-ink-2">
              <button onClick={() => go(page)} className="flex items-center gap-1.5 truncate rounded px-1.5 py-0.5 hover:bg-hover">
                <span>{icon}</span>
                <span className="truncate text-ink">{title}</span>
              </button>
              {catCrumb && (
                <>
                  <span className="text-ink-3">/</span>
                  <span className="flex items-center gap-1.5 truncate rounded px-1.5 py-0.5 text-ink">
                    {catCrumb.emoji} {catCrumb.name}
                  </span>
                </>
              )}
            </nav>
            <div className="ml-auto">{page !== 'categories' && page !== 'goals' && page !== 'settings' && <MonthSwitcher />}</div>
          </header>

          <main className="flex-1 overflow-y-auto">
            <div key={page + (category ?? '')} className="pb-32">
              {page === 'home' && <Home />}
              {page === 'transactions' && <Transactions />}
              {page === 'categories' && <Categories />}
              {page === 'budgets' && <Budgets />}
              {page === 'goals' && <Goals />}
              {page === 'settings' && <SettingsPage />}
            </div>
          </main>
        </div>
      </div>

      {peek && <TxPeek id={peek} />}
      <QuickAdd open={quick.open} preset={quick.preset} onClose={() => setQuick({ open: false })} />
    </UICtx.Provider>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
