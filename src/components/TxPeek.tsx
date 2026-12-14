import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Calendar, ChevronsRight, CircleCheck, Clock, Copy, CreditCard, Hash, Landmark, Layers, Receipt, Repeat, Tag as TagIcon, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import { dayLabel, fullDayLabel, monthLabel } from '../lib/format'
import { workTime } from '../lib/insights'
import { invoiceFor, isCard } from '../lib/cards'
import { AccountSelect, AmountInput, CategorySelect, MethodSelect, TypeSelect } from './properties'
import { Checkbox, InlineText, Tag } from './ui'
import { useDeleteTx } from './useDeleteTx'
import { cx } from '../lib/cx'
import { useFeedback } from './feedback'

function Prop({ icon, label, children, editable = true }: { icon: ReactNode; label: string; children: ReactNode; editable?: boolean }) {
  return (
    <div className="flex min-h-[34px] items-center gap-1 text-sm">
      <div className="flex w-[118px] shrink-0 items-center gap-2 px-1.5 text-ink-2 sm:w-[150px]">
        <span className="text-ink-3">{icon}</span>
        {label}
      </div>
      {/* Em telas de toque não existe "passar o mouse": o fundo mostra que o campo é editável */}
      <div className={cx('min-w-0 flex-1', editable && '[@media(hover:none)]:*:rounded [@media(hover:none)]:*:bg-hover')}>{children}</div>
    </div>
  )
}

/** Painel lateral com todos os detalhes de uma transação */
export function TxPeek({ id }: { id: string }) {
  const { state, updateTx, duplicateTx, catById } = useStore()
  const { openTx, go } = useUI()
  const remove = useDeleteTx()
  const { toast } = useFeedback()
  const tx = state.transactions.find((t) => t.id === id)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && openTx(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [openTx])

  if (!tx) return null
  const acc = state.accounts.find((a) => a.id === tx.accountId)
  const card = isCard(acc) ? acc : null
  const cat = tx.categoryId ? catById.get(tx.categoryId) : null
  const up = (patch: Partial<typeof tx>) => updateTx(tx.id, patch)
  const rule = tx.recurringId ? state.recurring.find((r) => r.id === tx.recurringId) : null

  return createPortal(
    <>
      <div className="anim-fade fixed inset-0 z-40 bg-black/10 dark:bg-black/30" onClick={() => openTx(null)} />
      <aside className="anim-peek fixed top-0 right-0 bottom-0 z-40 flex w-full max-w-[560px] flex-col bg-page shadow-pop" role="dialog" aria-label="Detalhes da transação">
        <div className="flex items-center justify-between px-3 py-2">
          <button onClick={() => openTx(null)} className="rounded p-1 text-ink-2 hover:bg-hover" aria-label="Fechar" title="Fechar (Esc)">
            <ChevronsRight size={18} />
          </button>
          <div className="flex gap-0.5">
            <button
              onClick={() => {
                duplicateTx(tx.id)
                openTx(null)
                toast('Cópia criada.')
              }}
              className="flex items-center gap-1.5 rounded px-2 py-1 text-sm text-ink-2 hover:bg-hover"
            >
              <Copy size={14} /> Duplicar
            </button>
            <button
              onClick={() => {
                openTx(null)
                remove(tx.id)
              }}
              className="flex items-center gap-1.5 rounded px-2 py-1 text-sm text-ink-2 hover:bg-hover hover:text-neg"
            >
              <Trash2 size={14} /> Excluir
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-8 pb-10 md:px-14">
          <div className="mt-6 text-[52px] leading-none">{cat?.emoji ?? (tx.type === 'income' ? '💰' : '🧾')}</div>
          <InlineText
            autoFocus={!tx.description}
            value={tx.description}
            onCommit={(v) => up({ description: v })}
            placeholder="Sem título"
            className="mt-3 text-[32px] font-bold tracking-tight"
          />
          <p className="mt-1 text-xs text-ink-3 [@media(hover:hover)]:hidden">Toque em qualquer campo para editar.</p>

          <div className="mt-4 space-y-0.5">
            <Prop icon={<Hash size={15} />} label="Valor">
              <AmountInput value={tx.amount} type={tx.type} onCommit={(n) => up({ amount: n })} className="!justify-start text-left" />
            </Prop>
            {tx.type === 'expense' && !tx.goalId && workTime(tx.amount, state.settings) && (
              <Prop icon={<Clock size={15} />} label="Em trabalho" editable={false}>
                <div className="flex min-h-[30px] items-center px-2 text-ink-2">≈ {workTime(tx.amount, state.settings)} do seu trabalho</div>
              </Prop>
            )}
            {tx.goalId ? (
              // Movimentação de meta: não é gasto nem receita, e o tipo não se troca daqui (mudaria o saldo da meta)
              <Prop icon={<Layers size={15} />} label="Tipo" editable={false}>
                <div className="flex min-h-[30px] items-center gap-1.5 px-2">
                  <span aria-hidden="true">🌱</span>
                  {tx.type === 'expense' ? 'Guardado' : 'Retirado'} {tx.type === 'expense' ? 'na meta' : 'da meta'} {state.goals.find((g) => g.id === tx.goalId)?.name ?? ''}
                </div>
              </Prop>
            ) : (
              <Prop icon={<Layers size={15} />} label="Tipo">
                <TypeSelect value={tx.type} onChange={(t) => up({ type: t, categoryId: t === tx.type ? tx.categoryId : null })} />
              </Prop>
            )}
            <Prop icon={<TagIcon size={15} />} label="Categoria">
              <CategorySelect value={tx.categoryId} type={tx.type} onChange={(id) => up({ categoryId: id })} />
            </Prop>
            <Prop icon={<Calendar size={15} />} label="Data">
              <div className="flex items-center rounded px-2 hover:bg-hover">
                <input type="date" value={tx.date} onChange={(e) => e.target.value && up({ date: e.target.value })} className="ghost-input min-h-[30px] cursor-pointer text-sm" />
              </div>
            </Prop>
            <Prop icon={<CreditCard size={15} />} label="Pagamento">
              <MethodSelect value={tx.method} onChange={(m) => up({ method: m })} />
            </Prop>
            <Prop icon={<Landmark size={15} />} label="Conta">
              <AccountSelect value={tx.accountId} onChange={(id) => up(isCard(state.accounts.find((a) => a.id === id)) ? { accountId: id, method: 'Cartão de crédito', paid: false, paidFrom: null } : { accountId: id, paidFrom: null })} />
            </Prop>
            {card && tx.type === 'expense' && (
              <Prop icon={<Receipt size={15} />} label="Fatura" editable={false}>
                <div className="flex min-h-[30px] items-center px-2 text-ink-2">
                  {monthLabel(invoiceFor(card, tx.date).key)} · vence {dayLabel(invoiceFor(card, tx.date).dueDate)}
                </div>
              </Prop>
            )}
            {(rule || tx.installment) && (
              <Prop icon={<Repeat size={15} />} label="Repetição" editable={false}>
                <div className="flex min-h-[30px] items-center gap-2 px-2">
                  {rule && (
                    <button
                      onClick={() => {
                        openTx(null)
                        go('recurring')
                      }}
                      className="hover:underline"
                    >
                      <Tag color="blue">🔁 Conta fixa · todo dia {rule.day}</Tag>
                    </button>
                  )}
                  {tx.installment && (
                    <Tag color="purple">
                      Parcela {tx.installment.n} de {tx.installment.total}
                    </Tag>
                  )}
                </div>
              </Prop>
            )}
            <Prop icon={<CircleCheck size={15} />} label={tx.type === 'income' ? 'Recebido' : 'Pago'}>
              <div className="flex min-h-[30px] items-center px-2">
                <Checkbox checked={tx.paid} onChange={(v) => up({ paid: v })} label="Pago" />
              </div>
            </Prop>
          </div>

          <div className="my-5 h-px bg-line" />
          <p className="mb-1 text-xs text-ink-3">{fullDayLabel(tx.date)}</p>
          <textarea
            defaultValue={tx.notes}
            key={tx.id}
            onBlur={(e) => e.target.value !== tx.notes && up({ notes: e.target.value })}
            placeholder="Adicione anotações… (ex.: dividido com a Ana)"
            rows={6}
            className="ghost-input resize-none text-[15px] leading-relaxed"
          />
        </div>
      </aside>
    </>,
    document.body,
  )
}
