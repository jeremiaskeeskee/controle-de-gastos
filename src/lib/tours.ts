/*
 * Roteiros do passeio guiado ("Como usar") de cada página.
 *
 * Cada passo aponta para um elemento marcado com data-tour="nome" na tela.
 * Passo sem `target` aparece no meio da tela. Se o elemento não estiver na
 * tela naquele momento (ex.: a pessoa ainda não tem cartão), o passo é pulado.
 *
 * Para mudar um texto de ajuda, basta mexer aqui, sem tocar nas páginas.
 */

export interface TourStep {
  target?: string
  title: string
  text: string
}

export type TourId = 'home' | 'transactions' | 'accounts' | 'goals'

export const TOURS: Record<TourId, TourStep[]> = {
  home: [
    {
      target: 'month-stats',
      title: 'Seu mês em um olhar',
      text: 'O saldo livre do mês (o que entrou, menos o que saiu e o que foi guardado em metas), quanto entrou, quanto saiu e o que ainda falta pagar. O dinheiro guardado aparece à parte: não é gasto, mas também não está livre. A linha mostra o saldo dia a dia.',
    },
    {
      target: 'bills',
      title: 'Contas a vencer',
      text: 'Aqui aparecem as contas que vencem nos próximos dias. Quando pagar, toque em “Paga” para tirar da lista.',
    },
    {
      target: 'quick-phrase',
      title: 'Lançar escrevendo',
      text: 'Escreva do jeito que você fala, como “mercado 45 pix ontem”, e aperte Enter. O Caderno entende valor, data, pagamento e categoria.',
    },
    {
      target: 'month-switcher',
      title: 'Trocar de mês',
      text: 'Use as setas para ver os meses anteriores ou planejar os próximos.',
    },
    {
      target: 'where-money',
      title: 'Para onde foi o dinheiro',
      text: 'Clique numa categoria para ver só as transações dela.',
    },
    {
      title: 'Pronto!',
      text: 'Para um lançamento completo, use “Nova transação” no menu ou aperte a tecla N. O botão “Como usar” fica sempre aqui se precisar de novo.',
    },
  ],
  transactions: [
    {
      target: 'tx-views',
      title: 'Três jeitos de ver',
      text: 'Tabela para editar rápido, Quadro para ver por categoria e Calendário para ver dia a dia.',
    },
    {
      target: 'tx-filters',
      title: 'Filtrar e buscar',
      text: 'Mostre só despesas ou só receitas. A lupa procura pela descrição.',
    },
    {
      target: 'tx-new',
      title: 'Nova transação',
      text: 'Abre o formulário completo, com parcelas e contas fixas.',
    },
    {
      target: 'tx-list',
      title: 'Editar e ver detalhes',
      text: 'Toque numa transação para abrir os detalhes. Na tabela do computador dá para clicar direto em cada campo e mudar.',
    },
    {
      target: 'tx-totals',
      title: 'Totais',
      text: 'Soma de tudo que está aparecendo, já considerando os filtros.',
    },
  ],
  accounts: [
    {
      target: 'acc-total',
      title: 'Quanto você tem',
      text: 'A soma das suas contas. Se tiver compras no cartão para pagar, mostra também quanto sobra depois das faturas.',
    },
    {
      target: 'acc-card',
      title: 'Cada conta',
      text: 'Clique no ícone ou no nome para mudar. “Ver transações” mostra só o que passou por essa conta, e o menu ⋯ tem mais opções.',
    },
    {
      target: 'credit-card',
      title: 'Cartão de crédito',
      text: 'Mostra a fatura atual e as próximas. Ajuste o dia de fechamento e de vencimento igual ao do seu banco.',
    },
    {
      target: 'pay-invoice',
      title: 'Pagar a fatura',
      text: 'Quando a fatura fecha, ela aparece aqui. Ao pagar, escolha de qual conta saiu o dinheiro.',
    },
    {
      target: 'acc-add',
      title: 'Criar contas',
      text: 'Adicione conta corrente, poupança, carteira ou um cartão de crédito.',
    },
  ],
  goals: [
    {
      target: 'goal-card',
      title: 'Sua meta',
      text: 'Clique no nome, no valor que quer juntar ou no prazo para mudar. A barra mostra quanto já foi.',
    },
    {
      target: 'goal-save',
      title: 'Guardar dinheiro',
      text: 'Registre cada valor que você guardou. Ele sai da conta e aparece como “Guardado em metas”: não conta como gasto, mas sai do saldo livre, para você não gastar esse dinheiro sem querer.',
    },
    {
      target: 'goal-whatif',
      title: 'E se eu cortar um gasto?',
      text: 'Simule cortar parte de um gasto e veja quantos meses antes você chega na meta.',
    },
    {
      target: 'goal-new',
      title: 'Nova meta',
      text: 'Crie quantas metas quiser: viagem, reserva de emergência, um notebook novo…',
    },
  ],
}

const SEEN_KEY = 'caderno:ajuda-vista'

export function tourSeen(id: TourId): boolean {
  try {
    return (JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]).includes(id)
  } catch {
    return false
  }
}

export function markTourSeen(id: TourId) {
  try {
    const list = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]
    if (!list.includes(id)) localStorage.setItem(SEEN_KEY, JSON.stringify([...list, id]))
  } catch {
    /* sem localStorage: o convite só volta a aparecer, nada quebra */
  }
}

/*
 * Pedido de passeio vindo da página Ajuda: ela guarda qual passeio a pessoa
 * escolheu e abre a página. O botão "Como usar" daquela página vê o pedido
 * e começa o passeio sozinho.
 */
let requested: TourId | null = null

export function requestTour(id: TourId) {
  requested = id
}

/** Devolve true (uma vez só) se alguém pediu este passeio */
export function takeRequestedTour(id: TourId): boolean {
  if (requested !== id) return false
  requested = null
  return true
}
