import { useState } from 'react'
import { ArrowLeftRight, ChevronRight, Landmark, LayoutDashboard, Search, Target, type LucideIcon } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import { requestTour, type TourId } from '../lib/tours'
import type { PageId } from '../lib/types'
import { PageHeader } from '../components/ui'

/** Os passeios guiados que existem hoje, cada um ligado à página onde acontece */
const PASSEIOS: { id: TourId; page: PageId; nome: string; texto: string; icon: LucideIcon }[] = [
  { id: 'home', page: 'home', nome: 'Visão geral', texto: 'Saldo livre, contas a vencer e para onde foi o dinheiro', icon: LayoutDashboard },
  { id: 'transactions', page: 'transactions', nome: 'Transações', texto: 'Tabela, quadro e calendário, com filtros e busca', icon: ArrowLeftRight },
  { id: 'accounts', page: 'accounts', nome: 'Contas e cartões', texto: 'Saldos, faturas e como pagar a fatura', icon: Landmark },
  { id: 'goals', page: 'goals', nome: 'Metas', texto: 'Guardar, retirar e acompanhar cada objetivo', icon: Target },
]

const DUVIDAS: [string, string][] = [
  [
    'Como lanço um gasto rápido?',
    'Na Visão geral, escreva do jeito que você fala, por exemplo “uber 23,50 ontem crédito”, e aperte Enter. O Caderno entende o valor, a data, a forma de pagamento e a categoria. Para um lançamento completo, use “Nova transação” no menu ou aperte a tecla N.',
  ],
  [
    'Como funciona a fatura do cartão?',
    'Cadastre o cartão em Contas com o dia de fechamento e de vencimento. Cada compra no crédito entra sozinha na fatura certa. Quando pagar, toque em “Pagar fatura” e escolha de qual conta saiu o dinheiro.',
  ],
  [
    'Guardar dinheiro numa meta conta como gasto?',
    'Não. O valor aparece à parte, como “Guardado em metas”. Ele não entra nas despesas, mas também sai do saldo livre, para você não gastar esse dinheiro sem querer.',
  ],
  [
    'Como lanço uma compra parcelada?',
    'Na nova transação, escolha o número de parcelas, ou escreva por exemplo “tênis 600 em 3x”. Cada parcela cai no mês certo e na fatura certa do cartão.',
  ],
  [
    'E as contas que se repetem todo mês?',
    'Crie em Contas fixas: aluguel, internet, assinaturas. O lançamento aparece sozinho todo mês, no dia certo. Se a conta acabar, preencha “termina em” e os meses seguintes deixam de aparecer.',
  ],
  [
    'O que é o preço em horas de trabalho?',
    'Em Configurações, informe sua renda e quantas horas trabalha por mês, e ligue “Mostrar o preço em horas de trabalho”. O Caderno passa a mostrar quanto tempo de trabalho cada gasto custa.',
  ],
  [
    'Como recebo lembrete das contas?',
    'Em Configurações, ligue “Avisar quando uma conta vencer” e permita as notificações. O aviso chega no dia do vencimento e na véspera, enquanto o Caderno estiver aberto. Os avisos também aparecem na Visão geral.',
  ],
  [
    'Meus dados estão seguros?',
    'Seu caderno fica salvo na sua conta e só você tem acesso. Mesmo assim, em Configurações você pode baixar um backup ou uma planilha das transações quando quiser.',
  ],
  [
    'Dá para usar no celular como aplicativo?',
    'Dá. Abra o site no navegador do celular e escolha “Adicionar à tela inicial” (no Chrome, fica no menu ⋮; no iPhone, no botão de compartilhar). Ele ganha um ícone como os outros apps.',
  ],
]

/** Tira acentos e deixa minúsculo, para a busca achar "fatura" mesmo escrito "Fátura" */
const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Central de ajuda: passeios guiados por cada página e respostas para as dúvidas mais comuns */
export function Help() {
  const { state } = useStore()
  const ui = useUI()
  const [busca, setBusca] = useState('')
  const nome = state.settings.name.trim().split(' ')[0]

  const termo = normalizar(busca.trim())
  const duvidas = termo ? DUVIDAS.filter(([p, r]) => normalizar(`${p} ${r}`).includes(termo)) : DUVIDAS

  const abrirPasseio = (id: TourId, page: PageId) => {
    requestTour(id)
    ui.go(page)
  }

  return (
    <>
      <PageHeader
        icon="🙋"
        title="Ajuda"
        description={`${nome ? `Oi, ${nome}! ` : ''}Escolha uma página para ver um passeio guiado por ela, ou procure sua dúvida abaixo.`}
      />
      <div className="mx-auto mt-8 w-full max-w-[1100px] space-y-10 px-5 sm:px-10 xl:px-24">
        <label className="flex h-12 items-center gap-2.5 rounded-lg border border-line-2 bg-card px-3.5 shadow-card focus-within:border-accent">
          <Search size={18} className="shrink-0 text-ink-3" aria-hidden="true" />
          <span className="sr-only">Procurar dúvida</span>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Procure: fatura, metas, parcelado, backup…"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-3"
          />
        </label>

        <section>
          <h2 className="text-[19px] font-semibold tracking-tight">Ver como funciona</h2>
          <p className="mt-0.5 text-sm text-ink-2">O passeio abre a página e mostra cada parte, passo a passo.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {PASSEIOS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => abrirPasseio(p.id, p.page)}
                className="flex min-w-0 items-center gap-3 rounded-lg border border-line bg-card p-3.5 text-left shadow-card transition hover:border-line-2"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                  <p.icon size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{p.nome}</span>
                  <span className="block text-xs text-ink-3">{p.texto}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-ink-3" />
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-[19px] font-semibold tracking-tight">Dúvidas comuns</h2>
          <div className="mt-3 divide-y divide-line rounded-lg border border-line bg-card shadow-card">
            {duvidas.map(([pergunta, resposta]) => (
              <details key={pergunta} className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 font-medium hover:bg-hover [&::-webkit-details-marker]:hidden">
                  <ChevronRight size={16} className="shrink-0 text-ink-3 transition-transform group-open:rotate-90" />
                  {pergunta}
                </summary>
                <p className="px-4 pb-4 pl-[42px] text-sm leading-relaxed text-ink-2">{resposta}</p>
              </details>
            ))}
            {duvidas.length === 0 && <p className="px-4 py-5 text-sm text-ink-2">Nenhuma dúvida com “{busca.trim()}”. Tente outra palavra.</p>}
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-accent-soft px-5 py-4">
          <div>
            <div className="font-semibold">Não achou o que procurava?</div>
            <div className="mt-0.5 text-sm text-ink-2">Nas páginas principais, o botão “Como usar”, no topo, mostra um passeio por ela.</div>
          </div>
          <button type="button" onClick={() => ui.go('plans')} className="bg-brand rounded-md px-3.5 py-2 text-sm font-semibold text-white transition hover:brightness-110">
            Ver os planos
          </button>
        </section>
      </div>
    </>
  )
}
