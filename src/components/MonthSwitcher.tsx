import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useUI } from '../lib/ui-context'
import { currentMonth, monthLabel, shiftMonth } from '../lib/format'

export function MonthSwitcher() {
  const { month, setMonth } = useUI()
  const isCurrent = month === currentMonth()
  return (
    <div data-tour="month-switcher" className="flex items-center gap-0.5 text-sm">
      <button onClick={() => setMonth(shiftMonth(month, -1))} className="rounded p-1 text-ink-2 hover:bg-hover" aria-label="Mês anterior">
        <ChevronLeft size={16} />
      </button>
      <span className="min-w-[130px] text-center font-medium">{monthLabel(month)}</span>
      <button onClick={() => setMonth(shiftMonth(month, 1))} className="rounded p-1 text-ink-2 hover:bg-hover" aria-label="Próximo mês">
        <ChevronRight size={16} />
      </button>
      {!isCurrent && (
        <button onClick={() => setMonth(currentMonth())} className="ml-1 rounded px-1.5 py-0.5 text-xs text-ink-2 hover:bg-hover">
          Hoje
        </button>
      )}
    </div>
  )
}
