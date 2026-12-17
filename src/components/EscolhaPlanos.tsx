import { useState } from 'react'
import { Check } from 'lucide-react'
import { PLANOS } from '../lib/acesso'
import { money } from '../lib/format'
import { cx } from '../lib/cx'

type Periodo = 'mensal' | 'anual'

/**
 * Os dois planos lado a lado, com a escolha entre mensal e anual.
 * Usado na página Planos e na tela de teste encerrado.
 * O pagamento ainda não existe: os botões avisam que a assinatura vem em breve.
 */
export function EscolhaPlanos() {
  const [periodo, setPeriodo] = useState<Periodo>('anual')
  const anual = periodo === 'anual'

  return (
    <div>
      {/* Mensal ou anual */}
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="radiogroup" aria-label="Forma de pagamento" className="inline-flex rounded-lg border border-line bg-card p-1">
          {(['mensal', 'anual'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={periodo === id}
              onClick={() => setPeriodo(id)}
              className={cx('flex min-h-10 items-center gap-2 rounded-md px-4 text-sm font-semibold transition', periodo === id ? 'bg-hover text-ink' : 'text-ink-3 hover:text-ink')}
            >
              {id === 'mensal' ? 'Mensal' : 'Anual'}
              {id === 'anual' && (
                <span className="rounded-full px-2 py-0.5 text-xs font-bold" style={{ background: 'var(--tag-green-bg)', color: 'var(--tag-green-fg)' }}>
                  Economize até 36%
                </span>
              )}
            </button>
          ))}
        </div>
        <span className="text-sm text-ink-2">{anual ? 'Pagamento único, uma vez por ano.' : 'Sem fidelidade: cancela quando quiser.'}</span>
      </div>

      {/* Os dois planos lado a lado */}
      <div className="grid gap-4 md:grid-cols-2">
        {PLANOS.map((p) => {
          const destaque = p.id === 'completo'
          const porMes = anual ? p.anual / 12 : p.mensal
          const economia = p.mensal * 12 - p.anual
          const suave = destaque ? 'text-white/85' : 'text-ink-3'
          return (
            <section
              key={p.id}
              aria-labelledby={`plano-${p.id}`}
              className={cx('flex flex-col rounded-2xl p-6', destaque ? 'bg-brand text-white shadow-[0_14px_40px_rgba(90,79,207,0.35)]' : 'border border-line bg-card shadow-card')}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id={`plano-${p.id}`} className="text-lg font-bold">
                  {p.nome}
                </h2>
                {destaque && <span className="rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">Recomendado</span>}
              </div>
              <p className={cx('mt-1 text-sm', destaque ? 'text-white/90' : 'text-ink-2')}>{p.para}</p>

              <div className="mt-6 flex flex-wrap items-baseline gap-x-2">
                {anual && <span className={cx('tnum text-lg line-through', suave)}>{money(p.mensal)}</span>}
                <span className="tnum text-[40px] leading-none font-extrabold tracking-tight">{money(porMes)}</span>
                <span className={cx('text-sm', suave)}>por mês</span>
              </div>

              {anual ? (
                <p className="mt-2.5 flex min-h-6 flex-wrap items-center gap-2 text-sm">
                  <span
                    className={cx('rounded-md px-2 py-0.5 font-semibold', destaque && 'bg-white text-[#3b2fa8]')}
                    style={destaque ? undefined : { background: 'var(--tag-green-bg)', color: 'var(--tag-green-fg)' }}
                  >
                    Economia de {money(economia)} no ano
                  </span>
                  <span className={suave}>{money(p.anual)} por ano</span>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setPeriodo('anual')}
                  className={cx('mt-2.5 min-h-6 self-start text-left text-sm underline-offset-2 hover:underline', destaque ? 'text-white' : 'text-accent')}
                >
                  No anual sai {money(p.anual / 12)} por mês. Ver o anual
                </button>
              )}

              <ul className="mt-6 flex-1 space-y-2.5">
                {p.itens.map((t) => (
                  <li key={t} className="flex gap-2.5 text-sm">
                    <Check size={16} className={cx('mt-0.5 shrink-0', destaque ? 'text-white' : 'text-accent')} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled
                className={cx(
                  'mt-7 min-h-12 cursor-not-allowed rounded-lg text-[15px] font-bold',
                  destaque ? 'bg-white text-[#3b2fa8] opacity-90' : 'border border-line-2 text-ink-2',
                )}
              >
                Assinatura em breve
              </button>
            </section>
          )
        })}
      </div>
    </div>
  )
}
