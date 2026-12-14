import { useEffect, useMemo, useState } from 'react'
import { CornerDownLeft, Zap } from 'lucide-react'
import { useStore } from '../lib/store'
import { fillDefaults, parseQuick } from '../lib/quickParse'
import { isCard } from '../lib/cards'
import { splitInstallments } from '../lib/recurring'
import { money, relativeDay, today, uid } from '../lib/format'
import { workTime } from '../lib/insights'
import { METHOD_COLOR } from '../lib/types'
import { useFeedback } from './feedback'
import { Tag } from './ui'
import { cx } from '../lib/cx'

const EXAMPLES = ['uber 23,50 ontem crédito', 'mercado 187,40 pix', 'recebi salário 5000', 'geladeira 3000 em 10x', 'café 8 carteira', 'farmácia 42 sexta débito']

/**
 * Lançar escrevendo uma frase: "uber 23 ontem crédito" vira uma despesa de R$ 23 em Transporte,
 * no cartão, com a data de ontem. Mostra o que entendeu antes de salvar.
 */
export function QuickPhrase({ className }: { className?: string }) {
  const { state, addTx, addTxs, deleteTx } = useStore()
  const { toast } = useFeedback()
  const [text, setText] = useState('')
  const [example, setExample] = useState(0)

  // Troca o exemplo do campo a cada poucos segundos, enquanto ele está vazio
  useEffect(() => {
    if (text) return
    const id = setInterval(() => setExample((i) => (i + 1) % EXAMPLES.length), 3500)
    return () => clearInterval(id)
  }, [text])

  const parsed = useMemo(() => {
    if (!text.trim()) return null
    const ctx = { categories: state.categories, accounts: state.accounts, history: state.transactions, today: today() }
    return fillDefaults(parseQuick(text, ctx), ctx)
  }, [text, state.categories, state.accounts, state.transactions])

  const cat = parsed?.categoryId ? state.categories.find((c) => c.id === parsed.categoryId) : null
  const acc = parsed?.accountId ? state.accounts.find((a) => a.id === parsed.accountId) : null
  const onCard = isCard(acc)
  const hours = parsed && parsed.type === 'expense' ? workTime(parsed.installments ? parsed.amount / parsed.installments : parsed.amount, state.settings) : null

  const save = () => {
    if (!parsed || parsed.amount <= 0) return
    const description = parsed.description || cat?.name || 'Sem título'
    const base = { type: parsed.type, categoryId: parsed.categoryId, method: parsed.method, accountId: parsed.accountId }
    if (parsed.installments) {
      const txs = splitInstallments(
        { ...base, notes: '', createdAt: Date.now() },
        { description, total: parsed.amount, count: parsed.installments, firstDate: parsed.date, todayISO: today(), group: uid(), makeId: uid },
      ).map((t) => (onCard ? { ...t, paid: false } : t))
      addTxs(txs)
      toast(`${description}: ${parsed.installments}x de ${money(txs[txs.length - 1].amount)} lançadas.`, { tone: 'success', undo: () => txs.forEach((t) => deleteTx(t.id)) })
    } else {
      const id = addTx({ ...base, description, amount: parsed.amount, date: parsed.date, paid: parsed.date <= today() && !onCard })
      toast(`${parsed.type === 'income' ? 'Receita' : 'Despesa'} lançada: ${description} · ${money(parsed.amount)}`, { tone: 'success', undo: () => deleteTx(id) })
    }
    setText('')
  }

  const ready = !!parsed && parsed.amount > 0

  return (
    <div data-tour="quick-phrase" className={cx('rounded-lg border border-line bg-card p-3 transition focus-within:border-accent', className)}>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <Zap size={17} className="shrink-0 text-accent" aria-hidden />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Escreva e aperte Enter… ex.: ${EXAMPLES[example]}`}
          className="ghost-input min-w-0 flex-1 text-[15px]"
          aria-label="Lançamento rápido: escreva o gasto ou a receita"
          enterKeyHint="done"
          autoComplete="off"
        />
        <button type="submit" disabled={!ready} className="flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-medium text-white disabled:opacity-30">
          Lançar <CornerDownLeft size={14} className="hidden sm:block" />
        </button>
      </form>

      {parsed && (
        <div className="anim-fade mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 text-xs" aria-live="polite">
          {parsed.amount > 0 ? (
            <span className={cx('tnum text-sm font-semibold', parsed.type === 'income' ? 'text-pos' : 'text-ink')}>
              {parsed.type === 'income' ? '+ ' : '− '}
              {money(parsed.amount)}
              {parsed.installments && <span className="font-normal text-ink-2"> em {parsed.installments}x de {money(parsed.amount / parsed.installments)}</span>}
            </span>
          ) : (
            <span className="text-ink-3">Falta o valor (ex.: 25,90)</span>
          )}
          {parsed.description && <span className="font-medium text-ink">{parsed.description}</span>}
          <Tag color={parsed.type === 'income' ? 'green' : 'red'}>{parsed.type === 'income' ? 'Receita' : 'Despesa'}</Tag>
          {cat ? (
            <Tag color={cat.color}>
              {cat.emoji} {cat.name}
            </Tag>
          ) : (
            <Tag>Sem categoria</Tag>
          )}
          <Tag>📅 {relativeDay(parsed.date)}</Tag>
          {/* No cartão de crédito o nome da conta já diz a forma de pagamento */}
          {!onCard && <Tag color={METHOD_COLOR[parsed.method]}>{parsed.method}</Tag>}
          {acc && (
            <Tag>
              {acc.emoji} {acc.name}
            </Tag>
          )}
          {hours && <span className="text-ink-3">≈ {hours} de trabalho</span>}
        </div>
      )}
    </div>
  )
}
