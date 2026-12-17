import { ChevronRight } from 'lucide-react'
import { DIAS_GRATIS, nomePlano, textoDiasRestantes } from '../lib/acesso'
import { EscolhaPlanos } from '../components/EscolhaPlanos'
import { useAcesso } from '../components/AcessoProvider'
import { cx } from '../lib/cx'
import { PageHeader } from '../components/ui'

/*
 * Página de planos. Os preços ficam em src/lib/acesso.ts (PLANOS).
 * O pagamento ainda não existe: a página mostra os valores, o que cada plano
 * inclui e como está o teste grátis da conta.
 * O Básico tem desconto menor no anual (≈17%) que o Completo (≈36%),
 * para o Completo anual ser a escolha mais vantajosa.
 */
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

export function Plans() {
  const { acesso } = useAcesso()
  return (
    <>
      <PageHeader icon="✨" title="Planos" description={`Teste tudo de graça por ${DIAS_GRATIS} dias, sem cartão. Depois, escolha o plano que combina com você.`} />
      <div className="mx-auto mt-8 w-full max-w-[1100px] px-5 sm:px-10 xl:px-24">
        <p className="rounded-lg px-4 py-3 text-sm" style={{ background: 'var(--tag-blue-bg)', color: 'var(--tag-blue-fg)' }}>
          {acesso.tipo === 'teste'
            ? `${textoDiasRestantes(acesso.diasRestantes)}. Até lá, tudo do Completo fica liberado. O pagamento ainda não está aberto.`
            : acesso.tipo === 'pago'
              ? `Seu acesso ao plano ${nomePlano(acesso.plano)} vai até ${acesso.ate.toLocaleDateString('pt-BR')}.`
              : 'O pagamento ainda não está aberto. Enquanto isso, tudo do Completo fica liberado para você usar.'}
        </p>

        <div className="mt-7">
          <EscolhaPlanos />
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
