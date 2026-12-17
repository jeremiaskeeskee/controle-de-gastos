import { useState, useSyncExternalStore } from 'react'
import { GOAL_SAVE_CAT } from '../lib/reducer'
import { ArrowLeftRight, ChartColumn, ChevronRight, CircleHelp, ChevronsLeft, Cloud, CloudOff, Landmark, LayoutDashboard, Loader2, LogOut, Moon, PiggyBank, Plus, Repeat, Settings, ShieldCheck, Sparkles, Sun, Monitor, Tags, Target, type LucideIcon } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useIsAdmin } from '../lib/admin'
import { DIAS_GRATIS, textoDiasRestantes } from '../lib/acesso'
import { useAcesso } from './AcessoProvider'
import { displayName, supabase, syncStatus } from '../lib/cloud'
import { useFeedback } from './feedback'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import type { PageId, Theme } from '../lib/types'
import { cx, dotColor } from '../lib/cx'

// O menu é dividido em grupos: o dia a dia primeiro, depois o planejamento, a organização e, por último, a ajuda
const GROUPS: { title: string | null; pages: { id: PageId; icon: LucideIcon; label: string }[] }[] = [
  {
    title: null,
    pages: [
      { id: 'home', icon: LayoutDashboard, label: 'Visão geral' },
      { id: 'transactions', icon: ArrowLeftRight, label: 'Transações' },
      { id: 'report', icon: ChartColumn, label: 'Relatório anual' },
    ],
  },
  {
    title: 'Planejamento',
    pages: [
      { id: 'recurring', icon: Repeat, label: 'Contas fixas' },
      { id: 'budgets', icon: PiggyBank, label: 'Orçamentos' },
      { id: 'goals', icon: Target, label: 'Metas' },
    ],
  },
  {
    title: 'Organização',
    pages: [
      { id: 'accounts', icon: Landmark, label: 'Contas' },
      { id: 'categories', icon: Tags, label: 'Categorias' },
    ],
  },
  {
    title: 'Suporte',
    pages: [
      { id: 'help', icon: CircleHelp, label: 'Ajuda' },
      { id: 'plans', icon: Sparkles, label: 'Planos' },
    ],
  },
]

// Só aparece para quem está na tabela "admins" do Supabase
const ADMIN_GROUP: (typeof GROUPS)[number] = {
  title: 'Administração',
  pages: [{ id: 'admin', icon: ShieldCheck, label: 'Painel do admin' }],
}

export function Sidebar({ onClose, onNavigate }: { onClose: () => void; onNavigate: () => void }) {
  const { state, setSettings } = useStore()
  const ui = useUI()
  const isAdmin = useIsAdmin()
  const groups = isAdmin === true ? [...GROUPS, ADMIN_GROUP] : GROUPS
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
    onNavigate()
  }

  return (
    <aside className="group/side flex h-full w-[248px] flex-col bg-side text-sm text-ink-2 select-none">
      {/* Workspace */}
      <div className="flex items-center gap-2 px-2 pt-2 pb-1">
        <button onClick={() => navigate('settings')} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 hover:bg-hover">
          <span className="bg-brand flex size-[24px] shrink-0 items-center justify-center rounded-md text-xs font-bold text-white shadow-sm">{initial}</span>
          <span className="truncate font-medium text-ink">{name ? `Caderno de ${name}` : 'Meu Caderno'}</span>
        </button>
        <button onClick={onClose} className="rounded p-1 text-ink-3 opacity-100 hover:bg-hover hover:text-ink md:opacity-0 md:group-hover/side:opacity-100" aria-label="Fechar barra lateral" title="Fechar barra lateral (Ctrl+\)">
          <ChevronsLeft size={18} />
        </button>
      </div>

      <div className="px-2">
        <button onClick={() => { ui.quickAdd(); onNavigate() }} className="bg-brand flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-white shadow-[0_4px_14px_rgba(90,79,207,0.35)] transition hover:brightness-110">
          <Plus size={16} strokeWidth={2.5} />
          <span className="flex-1 text-left font-semibold">Nova transação</span>
          <kbd className="rounded border border-white/30 px-1 text-[11px] text-white/80">N</kbd>
        </button>
      </div>

      <nav className="mt-3 flex-1 overflow-y-auto px-2 pb-4">
        {groups.map((g) => (
          <div key={g.title ?? 'inicio'} className={g.title ? 'mt-5' : undefined}>
            {g.title && <div className="mb-0.5 px-2 py-1 text-xs font-medium text-ink-3">{g.title}</div>}
            {g.pages.map((p) => {
              const active = ui.page === p.id && !(p.id === 'transactions' && ui.categoryFilter)
              return (
                <button
                  key={p.id}
                  onClick={() => navigate(p.id, null)}
                  aria-current={active ? 'page' : undefined}
                  className={cx('flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-hover', active && 'bg-accent-soft font-semibold text-accent hover:bg-accent-soft')}
                >
                  <p.icon size={17} strokeWidth={active ? 2.25 : 1.75} className={cx('mx-[2px] shrink-0', !active && 'text-ink-3')} />
                  <span className="truncate">{p.label}</span>
                </button>
              )
            })}
          </div>
        ))}

        <button onClick={() => setCatsOpen((o) => !o)} className="mt-5 mb-0.5 flex w-full items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink-3 hover:bg-hover">
          <span>Gastos por categoria</span>
          <ChevronRight size={12} className={cx('transition-transform', catsOpen && 'rotate-90')} />
        </button>
        {catsOpen &&
          state.categories
            .filter((c) => c.type === 'expense' && c.id !== GOAL_SAVE_CAT.id)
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

      <TrialBanner onOpen={() => navigate('plans')} />

      <div className="border-t border-line px-2 py-2">
        <AccountRow />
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

/** Quantos dias de teste grátis faltam, com a barrinha. Some quando a conta tem plano. */
function TrialBanner({ onOpen }: { onOpen: () => void }) {
  const { acesso } = useAcesso()
  if (acesso.tipo !== 'teste') return null
  const usados = DIAS_GRATIS - acesso.diasRestantes
  const perto = acesso.diasRestantes <= 3
  return (
    <div className="px-2 pb-2">
      <button
        type="button"
        onClick={onOpen}
        className={cx('w-full rounded-lg px-3 py-2.5 text-left text-xs transition hover:brightness-105', !perto && 'bg-accent-soft text-ink')}
        style={perto ? { background: 'var(--tag-orange-bg)', color: 'var(--tag-orange-fg)' } : undefined}
      >
        <b className="block text-[13px]">{textoDiasRestantes(acesso.diasRestantes)}</b>
        <span className="mt-0.5 block opacity-80">Ver os planos</span>
        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15" aria-hidden="true">
          <span className="block h-full rounded-full bg-accent" style={{ width: `${(usados / DIAS_GRATIS) * 100}%` }} />
        </span>
      </button>
    </div>
  )
}

/** Quem está logado, se está tudo salvo na nuvem e o botão de sair */
function AccountRow() {
  const { user, guest, exitGuest, signOut } = useAuth()
  const { confirm } = useFeedback()
  const status = useSyncExternalStore(syncStatus.subscribe, syncStatus.get)

  if (!user)
    return guest && supabase ? (
      <button onClick={exitGuest} className="mb-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 hover:bg-hover">
        <LogOut size={16} className="mx-[3px]" />
        <span>Sair da demonstração</span>
      </button>
    ) : null

  const name = displayName(user)
  const photo = user.user_metadata?.avatar_url as string | undefined
  const info = {
    saved: { icon: <Cloud size={12} />, text: 'Salvo na nuvem', cls: 'text-ink-3' },
    saving: { icon: <Loader2 size={12} className="animate-spin" />, text: 'Salvando…', cls: 'text-ink-3' },
    offline: { icon: <CloudOff size={12} />, text: 'Sem internet · salvo aqui', cls: 'text-[var(--tag-orange-fg)]' },
    error: { icon: <CloudOff size={12} />, text: 'Erro ao salvar · tentando', cls: 'text-neg' },
  }[status]

  const leave = async () => {
    const pending = status !== 'saved'
    const ok = await confirm({
      title: 'Sair da sua conta?',
      message: pending ? 'Algumas alterações ainda não chegaram à nuvem. Vamos tentar enviar antes de sair.' : 'Seus dados continuam salvos na nuvem e aparecem quando você entrar de novo.',
      confirmLabel: 'Sair',
    })
    if (ok) await signOut()
  }

  return (
    <div className="mb-1 flex items-center gap-2 rounded-md px-2 py-1.5">
      {photo ? (
        <img src={photo} alt="" referrerPolicy="no-referrer" className="size-7 shrink-0 rounded-full" />
      ) : (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-white">{(name || '?').charAt(0).toUpperCase()}</span>
      )}
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-[13px] font-medium text-ink" title={user.email ?? ''}>
          {name}
        </div>
        <div className={cx('flex items-center gap-1 text-[11px]', info.cls)} role="status">
          {info.icon}
          {info.text}
        </div>
      </div>
      <button onClick={leave} className="rounded p-1.5 text-ink-3 hover:bg-hover hover:text-ink" aria-label="Sair da conta" title="Sair da conta">
        <LogOut size={15} />
      </button>
    </div>
  )
}
