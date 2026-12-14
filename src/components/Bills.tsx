import { BellRing, Check, ChevronRight } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import { dueLabel, upcomingBills } from '../lib/insights'
import { money, today } from '../lib/format'
import { useFeedback } from './feedback'
import { cx } from '../lib/cx'

/** Contas que vencem nos próximos dias (ou já venceram), com atalho para marcar como paga */
export function Bills() {
  const { state, updateTx } = useStore()
  const ui = useUI()
  const { toast } = useFeedback()
  const bills = upcomingBills(state, today())
  if (bills.length === 0) return null

  const late = bills.some((b) => b.days < 0)
  return (
    <section data-tour="bills" className="rounded-lg border border-line p-3" style={{ background: late ? 'var(--tag-red-bg)' : 'var(--tag-yellow-bg)' }} aria-label="Contas a vencer">
      <div className="mb-1 flex items-center gap-2 px-1 text-sm font-medium">
        <BellRing size={15} className={late ? 'text-neg' : 'text-ink-2'} />
        {bills.length === 1 ? '1 conta para pagar' : `${bills.length} contas para pagar`}
      </div>
      <ul>
        {bills.map((b) => (
          <li key={b.key} className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm">
            <button onClick={() => (b.kind === 'tx' ? ui.openTx(b.refId) : ui.go('accounts'))} className="flex min-w-0 flex-1 items-center gap-2 text-left hover:underline">
              <span className="truncate">{b.title}</span>
              <span className={cx('shrink-0 text-xs', b.days < 0 ? 'font-medium text-neg' : 'text-ink-2')}>{dueLabel(b.days)}</span>
            </button>
            <span className="tnum shrink-0 font-medium">{money(b.amount)}</span>
            {b.kind === 'tx' ? (
              <button
                onClick={() => {
                  updateTx(b.refId, { paid: true })
                  toast(`${b.title} marcada como paga.`, { tone: 'success', undo: () => updateTx(b.refId, { paid: false }) })
                }}
                className="flex shrink-0 items-center gap-1 rounded-md border border-line-2 bg-page px-2 py-1 text-xs hover:bg-hover"
              >
                <Check size={13} /> Paga
              </button>
            ) : (
              <button onClick={() => ui.go('accounts')} className="flex shrink-0 items-center gap-0.5 rounded-md border border-line-2 bg-page px-2 py-1 text-xs hover:bg-hover">
                Pagar <ChevronRight size={13} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
