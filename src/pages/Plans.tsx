import { useState } from 'react'
import { Check, ChevronRight } from 'lucide-react'
import { money } from '../lib/format'
import { cx } from '../lib/cx'
import { PageHeader } from '../components/ui'

/*
 * Planos e preços num lugar só. O pagamento ainda não existe: a página mostra
 * os valores, o que cada plano inclui e o teste grátis.
 * O Básico tem desconto menor no anual (≈17%) que o Completo (≈36%),
 * para o Completo anual ser a escolha mais vantajosa.
 */
const DIAS_GRATIS = 14

const PLANOS = [
  {
    id: 'basico',
    nome: 'Básico',
    mensal: 7.9,
    anual: 79,
    para: 'O essencial para lançar os gastos e saber para onde vai o dinheiro.',
    itens: ['Lançamentos sem limite, também por frase', 'Visão geral com saldo livre e gráficos', 'Até 2 contas, 3 orçamentos e 1 meta', 'Contas fixas e parcelas automáticas', 'Relatório do ano na tela', 'Backup e planilha dos seus dados quando quiser'],
  },
  {
    id: 'completo',
    nome: 'Completo',
    mensal: 16.9,
    anual: 129,
    para: 'Para planejar o mês, cuidar dos cartões e fechar o ano sem susto.',
    itens: ['Tudo o que tem no Básico', 'Contas, cartões, orçamentos e metas sem limite', 'Faturas do cartão com pagar fatura', 'Lembretes das contas a vencer', 'Relatório do ano em PDF para guardar ou imprimir'],
  },
] as const

const SIM = '✓'
const NAO = '—'
const COMPARACAO: [string, string, string][] = [
  ['Lançamentos e lançar por frase', SIM, SIM],
  ['Visão geral e relatório do ano na tela', SIM, SIM],
  ['Contas fixas e parcelas automáticas', SIM, SIM],
  ['Contas e cartões', 'Até 2', 'Sem limite'],
  ['Orçamentos por categoria', 'Até 3', 'Sem limite'],
  ['Metas com guardar e retirar', '1 meta', 'Sem limite'],
  ['Faturas do cartão e pagar fatura', NAO, SIM],
  ['Lembretes de contas a vencer', NAO, SIM],
  ['Backup e planilha dos seus dados', SIM, SIM],
  ['Relatório do ano em PDF', NAO, SIM],
]

const PERGUNTAS: [string, string][] = [
  [
    `Como funcionam os ${DIAS_GRATIS} dias grátis?`,
    `Ao criar a conta, você usa tudo do Completo por ${DIAS_GRATIS} dias, sem cadastrar cartão. O app mostra quantos dias faltam. No fim, escolha o Básico ou o Completo para continuar.`,
  ],
  [
    'E se eu não escolher um plano?',
    'O acesso fica pausado, mas nada é apagado. Você ainda consegue entrar para baixar a cópia dos seus dados e, quando assinar, tudo volta do jeito que estava.',
  ],
  ['Mensal ou anual?', 'No anual você paga menos por mês: no Completo, a economia chega a 36%. No mensal, paga mês a mês e cancela quando quiser.'],
  [
    'Posso trocar de plano depois?',
    'Pode. Ao passar para o Completo, você paga só a diferença dos dias que faltam. Ao voltar para o Básico, a mudança vale no próximo pagamento, e o que passar dos limites fica guardado.',
  ],
  ['Meus dados continuam meus?', 'Sim. Em qualquer plano você baixa uma cópia completa ou uma planilha dos seus dados quando quiser.'],
]

type Periodo = 'mensal' | 'anual'

export function Plans() {
  const [periodo, setPeriodo] = useState<Periodo>('anual')
  const anual = periodo === 'anual'

  return (
    <>
      <PageHeader icon="✨" title="Planos" description={`Teste tudo de graça por ${DIAS_GRATIS} dias, sem cartão. Depois, escolha o plano que combina com você.`} />
      <div className="mx-auto mt-8 w-full max-w-[1100px] px-5 sm:px-10 xl:px-24">
        <p className="rounded-lg px-4 py-3 text-sm" style={{ background: 'var(--tag-blue-bg)', color: 'var(--tag-blue-fg)' }}>
          O pagamento ainda não está aberto. Enquanto isso, tudo do Completo fica liberado para você usar.
        </p>

        {/* Mensal ou anual */}
        <div className="mt-7 mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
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

        <section className="mt-12">
          <h2 className="text-[19px] font-semibold tracking-tight">Compare os planos</h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-card shadow-card">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-ink-3">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Recurso
                  </th>
                  <th scope="col" className="w-36 px-4 py-3 text-center font-semibold text-ink">
                    Básico
                  </th>
                  <th scope="col" className="w-36 px-4 py-3 text-center font-semibold text-accent">
                    Completo
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARACAO.map(([nome, b, c]) => (
                  <tr key={nome} className="border-t border-line">
                    <th scope="row" className="px-4 py-2.5 text-left font-normal">
                      {nome}
                    </th>
                    <td className={cx('px-4 py-2.5 text-center', b === NAO ? 'text-ink-3' : 'text-ink')}>{b}</td>
                    <td className={cx('px-4 py-2.5 text-center', c === NAO ? 'text-ink-3' : 'text-accent')}>{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-[19px] font-semibold tracking-tight">Perguntas sobre os planos</h2>
          <div className="mt-3 divide-y divide-line rounded-lg border border-line bg-card shadow-card">
            {PERGUNTAS.map(([pergunta, resposta]) => (
              <details key={pergunta} className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 font-medium hover:bg-hover [&::-webkit-details-marker]:hidden">
                  <ChevronRight size={16} className="shrink-0 text-ink-3 transition-transform group-open:rotate-90" />
                  {pergunta}
                </summary>
                <p className="px-4 pb-4 pl-[42px] text-sm leading-relaxed text-ink-2">{resposta}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
