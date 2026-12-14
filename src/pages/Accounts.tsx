import { useMemo, useState } from 'react'
import { MoreHorizontal, Palette, Plus, Trash2, ArrowRight } from 'lucide-react'
import { useStore } from '../lib/store'
import type { Account } from '../lib/types'
import { money, relativeDay, today } from '../lib/format'
import { AmountInput } from '../components/properties'
import { Callout, ColorList, EmojiButton, InlineText, MenuItem, MenuSep, PageHeader, Popover } from '../components/ui'
import { cx } from '../lib/cx'
import { useFeedback } from '../components/feedback'
import { useUI } from '../lib/ui-context'

/** Saldo de cada conta = saldo inicial + receitas recebidas − despesas pagas */
export function Accounts() {
  const { state, addAccount } = useStore()
  const balances = useMemo(() => {
    const m = new Map<string, { balance: number; pending: number; count: number }>()
    for (const a of state.accounts) m.set(a.id, { balance: a.initial, pending: 0, count: 0 })
    for (const t of state.transactions) {
      const b = t.accountId ? m.get(t.accountId) : undefined
      if (!b) continue
      b.count++
      const signed = t.type === 'income' ? t.amount : -t.amount
      if (t.paid) b.balance += signed
      else b.pending += signed
    }
    return m
  }, [state.accounts, state.transactions])

  const total = [...balances.values()].reduce((s, b) => s + b.balance, 0)
  const unassigned = state.transactions.filter((t) => !t.accountId).length

  return (
    <>
      <PageHeader icon="🏦" title="Contas" description="Onde está o seu dinheiro: conta corrente, poupança, carteira… O saldo considera só o que já foi pago ou recebido." />
      <div className="mx-auto mt-8 w-full max-w-[1100px] space-y-6 px-5 sm:px-10 xl:px-24">
        <div className="rounded-lg border border-line p-5">
          <div className="text-xs text-ink-2">Patrimônio em contas</div>
          <div className={cx('tnum mt-1 text-[30px] font-semibold tracking-tight', total < 0 && 'text-neg')}>{money(total)}</div>
        </div>

        {unassigned > 0 && (
          <Callout icon="💡">
            {unassigned} {unassigned === 1 ? 'transação não está ligada' : 'transações não estão ligadas'} a nenhuma conta e não entram nos saldos abaixo. Escolha a conta no painel da transação.
          </Callout>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {state.accounts.map((a) => (
            <AccountCard key={a.id} a={a} stats={balances.get(a.id)!} />
          ))}
          <button onClick={() => addAccount({})} className="flex min-h-[170px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-2 text-sm text-ink-3 hover:bg-hover hover:text-ink-2">
            <Plus size={16} /> Nova conta
          </button>
        </div>
      </div>
    </>
  )
}

function AccountCard({ a, stats }: { a: Account; stats: { balance: number; pending: number; count: number } }) {
  const { state, updateAccount, deleteAccount } = useStore()
  const { confirm } = useFeedback()
  const ui = useUI()
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [menu, setMenu] = useState<'none' | 'main' | 'color'>('none')
  const last = state.transactions.filter((t) => t.accountId === a.id && t.date <= today()).sort((x, y) => y.date.localeCompare(x.date))[0]

  const remove = async () => {
    setMenu('none')
    const ok = await confirm({
      title: `Excluir a conta “${a.name}”?`,
      message: 'As transações dela continuam existindo, só ficam sem conta.',
      confirmLabel: 'Excluir',
      danger: true,
    })
    if (ok) deleteAccount(a.id)
  }

  return (
    <div className="group overflow-hidden rounded-lg border border-line bg-card transition hover:shadow-[0_2px_10px_var(--line)]">
      <div className="h-2" style={{ background: `var(--tag-${a.color}-dot, var(--ink-3))` }} />
      <div className="p-4">
        <div className="flex items-start justify-between">
          <EmojiButton value={a.emoji} onChange={(e) => updateAccount(a.id, { emoji: e })} size="lg" />
          <button ref={setAnchor} onClick={() => setMenu(menu === 'none' ? 'main' : 'none')} className="rounded p-1 text-ink-3 hover:bg-hover hover:text-ink focus:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100" aria-label="Opções da conta">
            <MoreHorizontal size={16} />
          </button>
        </div>
        <InlineText value={a.name} onCommit={(v) => updateAccount(a.id, { name: v || 'Conta' })} className="mt-1 font-semibold" />
        <div className={cx('tnum mt-2 text-2xl font-semibold tracking-tight', stats.balance < 0 && 'text-neg')}>{money(stats.balance)}</div>
        {stats.pending !== 0 && (
          <div className="text-xs text-ink-3">
            {stats.pending < 0 ? `${money(-stats.pending)} a pagar` : `${money(stats.pending)} a receber`} · previsto {money(stats.balance + stats.pending)}
          </div>
        )}
        <div className="mt-3 space-y-0.5 border-t border-line pt-2 text-xs text-ink-3">
          <div className="flex items-center justify-between gap-2">
            <span className="shrink-0">Saldo inicial</span>
            <span className="w-28">
              <AmountInput value={a.initial} type="expense" onCommit={(n) => updateAccount(a.id, { initial: n })} className="!min-h-[24px] text-ink-2" />
            </span>
          </div>
          <div className="flex justify-between gap-2 px-0 py-0.5">
            <span>Último movimento</span>
            <span className="text-ink-2">{last ? relativeDay(last.date) : '—'}</span>
          </div>
        </div>
        <button onClick={() => ui.go('transactions', { account: a.id })} className="mt-3 flex w-full items-center justify-between rounded-md bg-hover px-3 py-2 text-sm text-ink-2 hover:text-ink">
          <span>Ver transações</span>
          <ArrowRight size={15} />
        </button>
      </div>
      <Popover anchor={anchor} open={menu !== 'none'} onClose={() => setMenu('none')} width={220} align="end">
        {menu === 'main' ? (
          <div className="p-1">
            <MenuItem icon={<Palette size={15} />} onClick={() => setMenu('color')}>
              Mudar cor
            </MenuItem>
            <MenuItem icon={<ArrowRight size={15} />} onClick={() => ui.go('transactions', { account: a.id })}>
              Ver transações
            </MenuItem>
            <MenuSep />
            <MenuItem danger icon={<Trash2 size={15} />} onClick={remove}>
              Excluir conta
            </MenuItem>
          </div>
        ) : (
          <ColorList
            value={a.color}
            onChange={(col) => {
              updateAccount(a.id, { color: col })
              setMenu('none')
            }}
          />
        )}
      </Popover>
    </div>
  )
}
