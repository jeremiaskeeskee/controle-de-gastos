import { useMemo, useState } from 'react'
import { MoreHorizontal, Palette, Plus, Trash2, ArrowRight, CreditCard, Check } from 'lucide-react'
import { useStore } from '../lib/store'
import type { Account } from '../lib/types'
import { dayLabel, money, monthLabel, relativeDay, today } from '../lib/format'
import { invoicesOf, isCard, type Card, type Invoice } from '../lib/cards'
import { AmountInput } from '../components/properties'
import { Callout, ColorList, EmojiButton, InlineText, MenuItem, MenuSep, PageHeader, Popover } from '../components/ui'
import { cx } from '../lib/cx'
import { useFeedback } from '../components/feedback'
import { useUI } from '../lib/ui-context'
import { isGoalMove } from '../lib/selectors'

/**
 * Saldo de cada conta = saldo inicial + receitas recebidas − despesas pagas.
 * Compras no cartão de crédito não mexem em saldo: saem da conta que pagou a fatura (paidFrom).
 */
export function Accounts() {
  const { state, addAccount } = useStore()
  const ui = useUI()
  const cardIds = useMemo(() => new Set(state.accounts.filter(isCard).map((a) => a.id)), [state.accounts])
  const balances = useMemo(() => {
    const m = new Map<string, { balance: number; pending: number; count: number }>()
    for (const a of state.accounts) m.set(a.id, { balance: a.initial, pending: 0, count: 0 })
    for (const t of state.transactions) {
      const target = t.accountId && cardIds.has(t.accountId) ? (t.paid ? t.paidFrom : null) : t.accountId
      if (t.accountId) {
        const own = m.get(t.accountId)
        if (own) own.count++
      }
      const b = target ? m.get(target) : undefined
      if (!b || cardIds.has(target!)) continue
      const signed = t.type === 'income' ? t.amount : -t.amount
      // Dinheiro de meta sai (ou volta) da conta no dia registrado: guardar em janeiro não mexe no saldo de hoje
      const done = isGoalMove(t) ? t.date <= today() : t.paid
      if (done) b.balance += signed
      else b.pending += signed
    }
    return m
  }, [state.accounts, state.transactions, cardIds])

  const total = state.accounts.filter((a) => !cardIds.has(a.id)).reduce((s, a) => s + (balances.get(a.id)?.balance ?? 0), 0)
  // Tudo que já foi comprado no cartão e ainda não foi pago
  const cardDebt = state.transactions.filter((t) => t.type === 'expense' && !t.paid && t.accountId && cardIds.has(t.accountId) && t.date <= today()).reduce((s, t) => s + t.amount, 0)
  const unassigned = state.transactions.filter((t) => !t.accountId).length
  // O que foi guardado saiu das contas, mas continua sendo seu: fica separado nas metas
  const inGoals = state.goals.reduce((s, g) => s + g.saved, 0)

  return (
    <>
      <PageHeader icon="🏦" title="Contas" description="Onde está o seu dinheiro: conta corrente, poupança, carteira… O saldo considera só o que já foi pago ou recebido." help="accounts" />
      <div className="mx-auto mt-8 w-full max-w-[1100px] space-y-6 px-5 sm:px-10 xl:px-24">
        <div data-tour="acc-total" className="flex flex-wrap items-end gap-x-10 gap-y-3 rounded-lg border border-line p-5">
          <div>
            <div className="text-xs text-ink-2">Patrimônio em contas</div>
            <div className={cx('tnum mt-1 text-[30px] font-semibold tracking-tight', total < 0 && 'text-neg')}>{money(total)}</div>
          </div>
          {cardDebt > 0 && (
            <>
              <div>
                <div className="text-xs text-ink-2">Compras no cartão a pagar</div>
                <div className="tnum mt-1 text-xl font-semibold text-neg">− {money(cardDebt)}</div>
              </div>
              <div>
                <div className="text-xs text-ink-2">Livre depois das faturas</div>
                <div className={cx('tnum mt-1 text-xl font-semibold', total - cardDebt < 0 && 'text-neg')}>{money(total - cardDebt)}</div>
              </div>
            </>
          )}
          {inGoals > 0 && (
            <button onClick={() => ui.go('goals')} className="-m-1.5 rounded-md p-1.5 text-left hover:bg-hover">
              <div className="text-xs text-ink-2">🌱 Guardado em metas</div>
              <div className="tnum mt-1 text-xl font-semibold">{money(inGoals)}</div>
              <div className="text-xs text-ink-3">Separado, não está livre para gastar</div>
            </button>
          )}
        </div>

        {unassigned > 0 && (
          <Callout icon="💡">
            {unassigned} {unassigned === 1 ? 'transação não está ligada' : 'transações não estão ligadas'} a nenhuma conta e não entram nos saldos abaixo. Escolha a conta no painel da transação.
          </Callout>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {state.accounts.map((a) => (isCard(a) ? <CreditCardCard key={a.id} card={a} /> : <AccountCard key={a.id} a={a} stats={balances.get(a.id)!} />))}
          <div data-tour="acc-add" className="grid min-h-[170px] grid-rows-2 gap-2">
            <button onClick={() => addAccount({})} className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-2 text-sm text-ink-3 hover:bg-hover hover:text-ink-2">
              <Plus size={16} /> Nova conta
            </button>
            <button
              onClick={() => addAccount({ name: 'Cartão de crédito', emoji: '💳', color: 'purple', closingDay: 1, dueDay: 10 })}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-2 text-sm text-ink-3 hover:bg-hover hover:text-ink-2"
            >
              <CreditCard size={16} /> Novo cartão de crédito
            </button>
          </div>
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
    <div data-tour="acc-card" className="group overflow-hidden rounded-lg border border-line bg-card transition hover:shadow-[0_2px_10px_var(--line)]">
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
            <MenuItem
              icon={<CreditCard size={15} />}
              onClick={() => {
                setMenu('none')
                updateAccount(a.id, { closingDay: a.savedClosingDay ?? 1, dueDay: a.savedDueDay ?? 10 })
              }}
            >
              É um cartão de crédito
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

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

/** Cartão de crédito: em vez de saldo, mostra as faturas (aberta, a pagar e as próximas) */
function CreditCardCard({ card }: { card: Card }) {
  const { state, updateAccount, deleteAccount, payTxs } = useStore()
  const { confirm, toast } = useFeedback()
  const ui = useUI()
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [menu, setMenu] = useState<'none' | 'main' | 'color'>('none')
  const [payAnchor, setPayAnchor] = useState<HTMLButtonElement | null>(null)
  const [paying, setPaying] = useState<Invoice | null>(null)
  const todayISO = today()
  const invoices = useMemo(() => invoicesOf(card, state.transactions, todayISO), [card, state.transactions, todayISO])
  const toPay = invoices.find((i) => i.status === 'atrasada' || i.status === 'fechada')
  const open = invoices.find((i) => i.status === 'aberta')
  const upcoming = invoices.filter((i) => i.status === 'aberta').slice(1, 4)
  const payers = state.accounts.filter((a) => !isCard(a))

  const pay = (inv: Invoice, from: string | null) => {
    const ids = inv.txs.filter((t) => !t.paid).map((t) => t.id)
    payTxs(ids, true, from)
    setPaying(null)
    toast(`Fatura de ${monthLabel(inv.key).toLowerCase()} paga: ${money(inv.unpaid)}.`, { tone: 'success', undo: () => payTxs(ids, false) })
  }

  const remove = async () => {
    setMenu('none')
    const ok = await confirm({ title: `Excluir o cartão “${card.name}”?`, message: 'As compras continuam existindo, só ficam sem conta.', confirmLabel: 'Excluir', danger: true })
    if (ok) deleteAccount(card.id)
  }

  const daySelect = (label: string, value: number, onChange: (d: number) => void) => (
    <label className="flex items-center justify-between gap-2">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="rounded border border-line-2 bg-pop px-1 py-0.5 text-ink-2" aria-label={label}>
        {DAYS.map((d) => (
          <option key={d} value={d}>
            dia {d}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <div data-tour="credit-card" className="group overflow-hidden rounded-lg border border-line bg-card transition hover:shadow-[0_2px_10px_var(--line)]">
      <div className="h-2" style={{ background: `var(--tag-${card.color}-dot, var(--ink-3))` }} />
      <div className="p-4">
        <div className="flex items-start justify-between">
          <EmojiButton value={card.emoji} onChange={(e) => updateAccount(card.id, { emoji: e })} size="lg" />
          <button ref={setAnchor} onClick={() => setMenu(menu === 'none' ? 'main' : 'none')} className="rounded p-1 text-ink-3 hover:bg-hover hover:text-ink focus:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100" aria-label="Opções do cartão">
            <MoreHorizontal size={16} />
          </button>
        </div>
        <InlineText value={card.name} onCommit={(v) => updateAccount(card.id, { name: v || 'Cartão' })} className="mt-1 font-semibold" />

        <div className="mt-2 text-xs text-ink-2">Fatura atual{open ? ` · fecha em ${dayLabel(open.closeDate)}` : ''}</div>
        <div className="tnum text-2xl font-semibold tracking-tight">{money(open?.total ?? 0)}</div>

        {toPay ? (
          <div data-tour="pay-invoice" className="mt-3 flex flex-wrap items-center gap-2 rounded-md p-2 text-sm" style={{ background: toPay.status === 'atrasada' ? 'var(--tag-red-bg)' : 'var(--tag-orange-bg)' }}>
            <div className="min-w-0 flex-1">
              <div className="text-xs text-ink-2">
                {toPay.status === 'atrasada' ? 'Venceu em' : 'Vence em'} {dayLabel(toPay.dueDate)}
              </div>
              <div className="tnum font-semibold">{money(toPay.unpaid)}</div>
            </div>
            <button
              ref={setPayAnchor}
              onClick={() => (payers.length <= 1 ? pay(toPay, payers[0]?.id ?? null) : setPaying(paying ? null : toPay))}
              className="flex shrink-0 items-center gap-1 rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-white hover:brightness-110"
            >
              <Check size={13} /> Pagar fatura
            </button>
          </div>
        ) : (
          <div className="mt-3 rounded-md bg-hover px-2 py-1.5 text-xs text-ink-2">Nenhuma fatura fechada para pagar.</div>
        )}

        {upcoming.length > 0 && (
          <div className="mt-3">
            <div className="mb-0.5 text-xs text-ink-3">Próximas faturas (parcelas e fixas)</div>
            {upcoming.map((i) => (
              <div key={i.key} className="flex justify-between text-xs">
                <span className="text-ink-2">{monthLabel(i.key)}</span>
                <span className="tnum">{money(i.total)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-3 space-y-1 border-t border-line pt-2 text-xs text-ink-3">
          {daySelect('Fecha no', card.closingDay, (d) => updateAccount(card.id, { closingDay: d }))}
          {daySelect('Vence no', card.dueDay, (d) => updateAccount(card.id, { dueDay: d }))}
        </div>
        <button onClick={() => ui.go('transactions', { account: card.id })} className="mt-3 flex w-full items-center justify-between rounded-md bg-hover px-3 py-2 text-sm text-ink-2 hover:text-ink">
          <span>Ver compras</span>
          <ArrowRight size={15} />
        </button>
      </div>

      <Popover anchor={payAnchor} open={!!paying} onClose={() => setPaying(null)} width={240} align="end">
        <div className="p-1">
          <div className="px-2 py-1 text-xs text-ink-3">Pagar com qual conta?</div>
          {payers.map((a) => (
            <MenuItem key={a.id} onClick={() => paying && pay(paying, a.id)}>
              {a.emoji} {a.name}
            </MenuItem>
          ))}
        </div>
      </Popover>
      <Popover anchor={anchor} open={menu !== 'none'} onClose={() => setMenu('none')} width={230} align="end">
        {menu === 'main' ? (
          <div className="p-1">
            <MenuItem icon={<Palette size={15} />} onClick={() => setMenu('color')}>
              Mudar cor
            </MenuItem>
            <MenuItem
              icon={<CreditCard size={15} />}
              onClick={() => {
                setMenu('none')
                updateAccount(card.id, { closingDay: null, dueDay: null, savedClosingDay: card.closingDay, savedDueDay: card.dueDay })
              }}
            >
              Não é cartão de crédito
            </MenuItem>
            <MenuSep />
            <MenuItem danger icon={<Trash2 size={15} />} onClick={remove}>
              Excluir cartão
            </MenuItem>
          </div>
        ) : (
          <ColorList
            value={card.color}
            onChange={(col) => {
              updateAccount(card.id, { color: col })
              setMenu('none')
            }}
          />
        )}
      </Popover>
    </div>
  )
}
