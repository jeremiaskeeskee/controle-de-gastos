import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react'
import { useStore } from '../lib/store'
import { useReducedMotion } from '../lib/hooks'
import { useUI } from '../lib/ui-context'
import { money, monthLabel, monthShort, pct } from '../lib/format'
import { byCategory, totals } from '../lib/selectors'
import { PageHeader, SectionTitle } from '../components/ui'
import { cx, dotColor } from '../lib/cx'
import { useFeedback } from '../components/feedback'

const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

export function Report() {
  const { state } = useStore()
  const ui = useUI()
  const reduced = useReducedMotion()
  const [year, setYear] = useState(() => Number(ui.month.slice(0, 4)))
  const yearTxs = useMemo(() => state.transactions.filter((t) => t.date.startsWith(String(year))), [state.transactions, year])
  const t = totals(yearTxs)
  const cats = byCategory(yearTxs, state.categories)

  const months = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const m = `${year}-${String(i + 1).padStart(2, '0')}`
        const tt = totals(yearTxs.filter((x) => x.date.startsWith(m)))
        return { m, label: monthShort(m), Receitas: tt.income, Despesas: tt.expense, guardado: tt.saved, saldo: tt.balance }
      }),
    [yearTxs, year],
  )
  const active = months.filter((m) => m.Receitas || m.Despesas || m.guardado)
  const avgExpense = active.length ? t.expense / active.length : 0
  const best = [...active].sort((a, b) => b.saldo - a.saldo)[0]
  const years = [...new Set(state.transactions.map((x) => Number(x.date.slice(0, 4))))].sort()
  const { toast } = useFeedback()
  const [making, setMaking] = useState(false)

  // O gerador de PDF só é baixado quando a pessoa pede, para não pesar no carregamento do app
  const downloadPdf = async () => {
    setMaking(true)
    try {
      const { downloadReportPdf } = await import('../lib/reportPdf')
      downloadReportPdf({
        year,
        owner: state.settings.name,
        income: t.income,
        expense: t.expense,
        saved: t.saved,
        balance: t.balance,
        avgExpense,
        months: months.map((m) => ({ label: monthLabel(m.m).split(' ')[0], income: m.Receitas, expense: m.Despesas, saved: m.guardado, balance: m.saldo })),
        categories: cats.slice(0, 10).map(({ value, cat }) => ({ name: cat?.name ?? 'Sem categoria', value, pct: pct(value, t.expense) })),
      })
    } catch {
      toast('Não foi possível gerar o PDF. Verifique a internet e tente de novo.')
    } finally {
      setMaking(false)
    }
  }

  return (
    <>
      <PageHeader
        icon="📊"
        title={`Relatório de ${year}`}
        description="O ano inteiro em um só lugar. Baixe em PDF para guardar ou compartilhar."
        actions={
          <div className="flex items-center gap-1 print:hidden">
            <button onClick={() => setYear(year - 1)} disabled={!!years.length && year <= years[0]} className="rounded p-1.5 text-ink-2 hover:bg-hover disabled:opacity-30" aria-label="Ano anterior">
              <ChevronLeft size={16} />
            </button>
            <span className="tnum w-12 text-center text-sm font-medium">{year}</span>
            <button onClick={() => setYear(year + 1)} disabled={!!years.length && year >= years[years.length - 1]} className="rounded p-1.5 text-ink-2 hover:bg-hover disabled:opacity-30" aria-label="Próximo ano">
              <ChevronRight size={16} />
            </button>
            <button onClick={downloadPdf} disabled={making} className="ml-2 flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-medium text-white hover:brightness-110 disabled:opacity-60">
              <Download size={15} /> {making ? 'Gerando…' : 'Baixar PDF'}
            </button>
            <button onClick={() => window.print()} className="hidden size-8 items-center justify-center rounded-md border border-line-2 text-ink-2 hover:bg-hover sm:flex" aria-label="Imprimir" title="Imprimir">
              <Printer size={15} />
            </button>
          </div>
        }
      />

      <div className="@container mx-auto mt-8 w-full max-w-[1100px] space-y-10 px-5 sm:px-10 xl:px-24">
        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
          <Stat label="Receitas no ano" value={money(t.income)} hint={best ? `Melhor mês: ${monthLabel(best.m).split(' ')[0].toLowerCase()}` : undefined} />
          <Stat label="Despesas no ano" value={money(t.expense)} hint={active.length ? `Média de ${money(avgExpense)} por mês` : undefined} />
          <Stat label="🌱 Guardado em metas" value={money(t.saved)} hint={t.income && t.saved > 0 ? `${pct(t.saved, t.income)}% da renda · fora do saldo livre` : 'Não é gasto, mas fica separado'} />
          <Stat label="Saldo livre do ano" value={money(t.balance)} tone={t.balance >= 0 ? 'pos' : 'neg'} hint={!t.income ? undefined : t.balance >= 0 ? `Sobrou ${pct(t.balance, t.income)}% da renda` : `Saiu ${pct(-t.balance, t.income)}% a mais do que entrou`} />
        </div>

        <section>
          <SectionTitle
            right={
              <div className="flex items-center gap-3 text-xs text-ink-2">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-pos" />
                  Receitas
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-neg" />
                  Despesas
                </span>
              </div>
            }
          >
            Mês a mês
          </SectionTitle>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2} barCategoryGap="24%">
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-3)', fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-3)', fontSize: 11 }} tickFormatter={(v: number) => `R$ ${compact.format(v)}`} width={64} />
                <Tooltip
                  cursor={{ fill: 'var(--hover)' }}
                  content={({ active: on, payload, label }) =>
                    on && payload?.length ? (
                      <div className="rounded-md bg-pop px-3 py-2 text-xs shadow-pop">
                        <div className="mb-1 font-medium capitalize">{label}</div>
                        {payload.map((p) => (
                          <div key={String(p.name)} className="flex items-center gap-2 text-ink-2">
                            <span className="size-2 rounded-full" style={{ background: String(p.color) }} />
                            {p.name}
                            <span className="tnum ml-auto pl-3 font-medium text-ink">{money(Number(p.value))}</span>
                          </div>
                        ))}
                      </div>
                    ) : null
                  }
                />
                <Bar dataKey="Receitas" fill="var(--pos)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={!reduced} />
                <Bar dataKey="Despesas" fill="var(--neg)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={!reduced} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="grid gap-10 @3xl:grid-cols-[1.2fr_1fr]">
          <section>
            <SectionTitle>Tabela do ano</SectionTitle>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-3">
                  <th className="py-1.5 font-normal">Mês</th>
                  <th className="py-1.5 text-right font-normal">Receitas</th>
                  <th className="py-1.5 text-right font-normal">Despesas</th>
                  <th className="py-1.5 text-right font-normal">Guardado</th>
                  <th className="py-1.5 text-right font-normal">Saldo livre</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => (
                  <tr key={m.m} className={cx('border-b border-line', !m.Receitas && !m.Despesas && !m.guardado && 'text-ink-3')}>
                    <td className="py-1.5 capitalize">{monthLabel(m.m).split(' ')[0]}</td>
                    <td className="tnum py-1.5 text-right">{money(m.Receitas)}</td>
                    <td className="tnum py-1.5 text-right">{money(m.Despesas)}</td>
                    <td className="tnum py-1.5 text-right">{money(m.guardado)}</td>
                    <td className={cx('tnum py-1.5 text-right font-medium', m.saldo > 0 && 'text-pos', m.saldo < 0 && 'text-neg')}>{money(m.saldo)}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="py-2">Total</td>
                  <td className="tnum py-2 text-right">{money(t.income)}</td>
                  <td className="tnum py-2 text-right">{money(t.expense)}</td>
                  <td className="tnum py-2 text-right">{money(t.saved)}</td>
                  <td className={cx('tnum py-2 text-right', t.balance >= 0 ? 'text-pos' : 'text-neg')}>{money(t.balance)}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section>
            <SectionTitle>Maiores gastos do ano</SectionTitle>
            {cats.length === 0 && <p className="py-4 text-sm text-ink-3">Sem despesas neste ano.</p>}
            <div className="space-y-2">
              {cats.slice(0, 8).map(({ id, value, cat }) => (
                <div key={id}>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-5 text-center">{cat?.emoji ?? '❔'}</span>
                    <span className="flex-1 truncate">{cat?.name ?? 'Sem categoria'}</span>
                    <span className="text-xs text-ink-3">{pct(value, t.expense)}%</span>
                    <span className="tnum w-28 text-right font-medium">{money(value)}</span>
                  </div>
                  <div className="mt-1 ml-7 h-1.5 overflow-hidden rounded-full bg-hover">
                    <div className="h-full rounded-full" style={{ width: `${(value / (cats[0]?.value || 1)) * 100}%`, background: cat ? dotColor(cat.color) : 'var(--ink-3)' }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  )
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'pos' | 'neg' }) {
  return (
    <div className="rounded-lg border border-line p-3.5">
      <div className="text-xs text-ink-2">{label}</div>
      <div className={cx('tnum mt-1.5 truncate text-[20px] font-semibold tracking-tight', tone === 'pos' && 'text-pos', tone === 'neg' && 'text-neg')}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-xs text-ink-3">{hint}</div>}
    </div>
  )
}
