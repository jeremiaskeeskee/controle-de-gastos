import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useStore } from '../lib/store'
import { spendToday } from '../lib/insights'
import { money, today } from '../lib/format'
import { AmountInput } from './properties'
import { cx } from '../lib/cx'

/** "Hoje você ainda pode gastar R$ X": a resposta direta, com a conta explicada logo abaixo */
export function SpendToday() {
  const { state, setSettings } = useStore()
  const [open, setOpen] = useState(false)
  const r = spendToday(state, today())

  if (!r) {
    return (
      <div data-tour="spend-today" className="rounded-lg border border-dashed border-line-2 p-4">
        <div className="text-sm font-medium">Quanto você pode gastar por dia?</div>
        <p className="mt-0.5 text-sm text-ink-2">Informe sua renda do mês (o que cai na conta) e o Caderno calcula, todo dia, quanto ainda dá para gastar.</p>
        <div className="mt-3 flex items-center gap-2 text-sm">
          <span className="text-ink-2">Renda mensal:</span>
          <span className="w-36 rounded-md border border-line-2">
            <AmountInput value={state.settings.income} type="expense" onCommit={(n) => setSettings({ income: n })} />
          </span>
        </div>
      </div>
    )
  }

  const over = r.leftToday < 0
  const broke = r.monthLeft < 0
  return (
    <div data-tour="spend-today" className={cx('rounded-lg border p-4 sm:p-5', broke ? 'border-neg/40' : 'border-line')} style={{ background: broke ? 'var(--tag-red-bg)' : over ? 'var(--tag-orange-bg)' : 'var(--tag-green-bg)' }}>
      {broke ? (
        <>
          <div className="text-sm text-ink-2">Este mês já passou da renda</div>
          <div className="tnum mt-0.5 text-[28px] font-bold tracking-tight text-neg">{money(-r.monthLeft)} no vermelho</div>
          <p className="mt-1 text-sm text-ink-2">Contando o que ainda vai vencer. Vale segurar os gastos até o próximo pagamento.</p>
        </>
      ) : over ? (
        <>
          <div className="text-sm text-ink-2">Hoje você passou do ideal em</div>
          <div className="tnum mt-0.5 text-[28px] font-bold tracking-tight">{money(-r.leftToday)}</div>
          <p className="mt-1 text-sm text-ink-2">
            Tudo bem: amanhã o valor por dia se ajusta. Para o resto do mês sobram <strong className="tnum">{money(r.monthLeft)}</strong>.
          </p>
        </>
      ) : (
        <>
          <div className="text-sm text-ink-2">Hoje você ainda pode gastar</div>
          <div className="tnum mt-0.5 text-[32px] leading-tight font-bold tracking-tight text-pos">{money(r.leftToday)}</div>
          <p className="mt-1 text-sm text-ink-2">
            {money(r.perDay)} por dia até o fim do mês · {r.daysLeft === 1 ? 'último dia' : `faltam ${r.daysLeft} dias`}
            {r.spentToday > 0 && <> · já gastou {money(r.spentToday)} hoje</>}
          </p>
        </>
      )}

      <button onClick={() => setOpen((o) => !o)} className="mt-2 flex items-center gap-1 text-xs text-ink-2 hover:text-ink" aria-expanded={open}>
        Como esse valor é calculado <ChevronDown size={13} className={cx('transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="anim-fade mt-2 max-w-sm space-y-1 text-sm">
          <Line label="Renda do mês" value={r.income} />
          <Line label="Já gasto antes de hoje" value={-r.spentBefore} />
          <Line label="Contas que ainda vão vencer" value={-r.committed} />
          <div className="border-t border-line pt-1">
            <Line label={`Dividido por ${r.daysLeft} ${r.daysLeft === 1 ? 'dia' : 'dias'}`} value={r.perDay} strong />
          </div>
          <p className="pt-1 text-xs text-ink-3">
            A renda é a maior entre a informada em Configurações ({money(state.settings.income)}) e as receitas lançadas no mês. Compras no cartão contam no dia da compra.
          </p>
        </div>
      )}
    </div>
  )
}

function Line({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-ink-2">{label}</span>
      <span className={cx('tnum', strong && 'font-semibold')}>
        {value < 0 ? '− ' : ''}
        {money(Math.abs(value))}
      </span>
    </div>
  )
}
