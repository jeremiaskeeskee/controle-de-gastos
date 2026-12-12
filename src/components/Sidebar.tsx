import { useState } from 'react'
import { ChevronRight, ChevronsLeft, Moon, Plus, Settings, Sun, Monitor } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import type { PageId, Theme } from '../lib/types'
import { cx, dotColor } from './ui'

const PAGES: { id: PageId; icon: string; label: string }[] = [
  { id: 'home', icon: '🏡', label: 'Visão geral' },
  { id: 'transactions', icon: '🧾', label: 'Transações' },
  { id: 'budgets', icon: '🎯', label: 'Orçamentos' },
  { id: 'categories', icon: '🏷️', label: 'Categorias' },
  { id: 'goals', icon: '🌱', label: 'Metas' },
]

export function Sidebar({ onClose }: { onClose: () => void }) {
  const { state, setSettings } = useStore()
  const ui = useUI()
  const [catsOpen, setCatsOpen] = useState(true)
  const name = state.settings.name.trim()
  const initial = (name || 'C').charAt(0).toUpperCase()

  const themes: { id: Theme; icon: typeof Sun; label: string }[] = [
    { id: 'light', icon: Sun, label: 'Claro' },
    { id: 'dark', icon: Moon, label: 'Escuro' },
    { id: 'system', icon: Monitor, label: 'Sistema' },
  ]

  const navigate = (p: PageId, category?: string | null) => {
    ui.go(p, { category })
    if (window.innerWidth < 900) onClose()
  }

  return (
    <aside className="group/side flex h-full w-[248px] flex-col bg-side text-sm text-ink-2 select-none">
      {/* Workspace */}
      <div className="flex items-center gap-2 px-2 pt-2 pb-1">
        <button onClick={() => navigate('settings')} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 hover:bg-hover">
          <span className="flex size-[22px] shrink-0 items-center justify-center rounded bg-ink text-xs font-semibold text-page">{initial}</span>
          <span className="truncate font-medium text-ink">{name ? `Caderno de ${name}` : 'Meu Caderno'}</span>
        </button>
        <button onClick={onClose} className="rounded p-1 text-ink-3 opacity-100 hover:bg-hover hover:text-ink md:opacity-0 md:group-hover/side:opacity-100" aria-label="Fechar barra lateral" title="Fechar barra lateral (Ctrl+\)">
          <ChevronsLeft size={18} />
        </button>
      </div>

      <div className="px-2">
        <button onClick={() => ui.quickAdd()} className="flex w-full items-center gap-2 rounded-md px-2 py-1 hover:bg-hover">
          <span className="flex size-[22px] items-center justify-center rounded-full bg-accent text-white">
            <Plus size={14} strokeWidth={2.5} />
          </span>
          <span className="flex-1 text-left font-medium text-ink">Nova transação</span>
          <kbd className="rounded border border-line-2 px-1 text-[11px] text-ink-3">N</kbd>
        </button>
      </div>

      <nav className="mt-3 flex-1 overflow-y-auto px-2 pb-4">
        {PAGES.map((p) => {
          const active = ui.page === p.id && !(p.id === 'transactions' && ui.categoryFilter)
          return (
            <button
              key={p.id}
              onClick={() => navigate(p.id, null)}
              className={cx('flex w-full items-center gap-2 rounded-md px-2 py-1 hover:bg-hover', active && 'bg-active font-medium text-ink')}
            >
              <span className="w-[22px] text-center text-base leading-none">{p.icon}</span>
              <span className="truncate">{p.label}</span>
            </button>
          )
        })}

        <button onClick={() => setCatsOpen((o) => !o)} className="mt-5 mb-0.5 flex w-full items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink-3 hover:bg-hover">
          <span>Categorias</span>
          <ChevronRight size={12} className={cx('transition-transform', catsOpen && 'rotate-90')} />
        </button>
        {catsOpen &&
          state.categories
            .filter((c) => c.type === 'expense')
            .map((c) => {
              const active = ui.page === 'transactions' && ui.categoryFilter === c.id
              return (
                <button
                  key={c.id}
                  onClick={() => navigate('transactions', c.id)}
                  className={cx('flex w-full items-center gap-2 rounded-md px-2 py-[3px] hover:bg-hover', active && 'bg-active font-medium text-ink')}
                >
                  <span className="w-[22px] text-center leading-none">{c.emoji}</span>
                  <span className="flex-1 truncate text-left">{c.name}</span>
                  <span className="size-1.5 rounded-full" style={{ background: dotColor(c.color) }} />
                </button>
              )
            })}
      </nav>

      <div className="border-t border-line px-2 py-2">
        <button onClick={() => navigate('settings')} className={cx('flex w-full items-center gap-2 rounded-md px-2 py-1 hover:bg-hover', ui.page === 'settings' && 'bg-active text-ink')}>
          <Settings size={16} className="mx-[3px]" />
          <span>Configurações</span>
        </button>
        <div className="mt-1.5 flex rounded-md bg-hover p-0.5">
          {themes.map((t) => (
            <button
              key={t.id}
              onClick={() => setSettings({ theme: t.id })}
              title={t.label}
              aria-label={`Tema ${t.label}`}
              className={cx('flex flex-1 items-center justify-center gap-1 rounded py-1 text-xs', state.settings.theme === t.id ? 'bg-page text-ink shadow-sm' : 'hover:text-ink')}
            >
              <t.icon size={13} />
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  )
}
