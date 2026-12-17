export type TagColor =
  | 'default'
  | 'gray'
  | 'brown'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red'

export const TAG_COLORS: TagColor[] = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red']

export const COLOR_LABEL: Record<TagColor, string> = {
  default: 'Padrão',
  gray: 'Cinza',
  brown: 'Marrom',
  orange: 'Laranja',
  yellow: 'Amarelo',
  green: 'Verde',
  blue: 'Azul',
  purple: 'Roxo',
  pink: 'Rosa',
  red: 'Vermelho',
}

export type TxType = 'expense' | 'income'

export interface Category {
  id: string
  name: string
  emoji: string
  color: TagColor
  type: TxType
  /** Orçamento mensal (apenas despesas). 0 = sem orçamento */
  budget: number
}

export const METHODS = ['Pix', 'Cartão de crédito', 'Cartão de débito', 'Dinheiro', 'Boleto', 'Transferência'] as const
export type Method = (typeof METHODS)[number]

export const METHOD_COLOR: Record<Method, TagColor> = {
  Pix: 'green',
  'Cartão de crédito': 'purple',
  'Cartão de débito': 'blue',
  Dinheiro: 'yellow',
  Boleto: 'orange',
  Transferência: 'gray',
}

export interface Transaction {
  id: string
  description: string
  amount: number
  type: TxType
  categoryId: string | null
  /** YYYY-MM-DD */
  date: string
  method: Method
  paid: boolean
  notes: string
  createdAt: number
  /** Movimentação ligada a uma meta (guardar = despesa, retirar = receita) */
  goalId?: string | null
  /** Conta/carteira de onde o dinheiro saiu ou para onde entrou */
  accountId?: string | null
  /** Gerada por uma transação fixa (mensal) */
  recurringId?: string | null
  /** Parcela de uma compra parcelada */
  installment?: Installment | null
  /** Compra no cartão de crédito já paga: conta de onde saiu o dinheiro da fatura */
  paidFrom?: string | null
}

export interface Installment {
  group: string
  n: number
  total: number
}

/** Regra de transação fixa: gera um lançamento por mês automaticamente */
export interface Recurring {
  id: string
  description: string
  amount: number
  type: TxType
  categoryId: string | null
  method: Method
  accountId: string | null
  /** Dia do mês (1–31; meses mais curtos usam o último dia) */
  day: number
  /** Primeiro mês, 'YYYY-MM' */
  start: string
  /** Último mês (inclusive) ou null para sem fim */
  end: string | null
  /** Meses em que o lançamento foi apagado de propósito e não deve voltar */
  skipped: string[]
  active: boolean
}

export interface Account {
  id: string
  name: string
  emoji: string
  color: TagColor
  /** Saldo inicial, antes das transações registradas */
  initial: number
  /** Preenchidos quando a conta é um cartão de crédito: dia em que a fatura fecha e dia em que vence */
  closingDay?: number | null
  dueDay?: number | null
  /** Dias guardados quando o cartão vira conta comum, para voltar com eles se virar cartão de novo */
  savedClosingDay?: number | null
  savedDueDay?: number | null
}

export interface Goal {
  id: string
  name: string
  emoji: string
  color: TagColor
  target: number
  saved: number
  deadline: string | null
}

export type Theme = 'light' | 'dark' | 'system'

export interface Settings {
  theme: Theme
  name: string
  sidebarOpen: boolean
  /** true enquanto o usuário está explorando os dados de exemplo */
  demo: boolean
  /** Renda líquida mensal (0 = não informada). Usada em "quanto posso gastar" e no preço em horas */
  income: number
  /** Horas trabalhadas por mês */
  workHours: number
  /** Mostrar o preço das despesas em horas de trabalho */
  showWorkHours: boolean
  /** Avisar sobre contas que vencem (notificação do navegador) */
  reminders: boolean
}

export interface AppState {
  version: 1
  transactions: Transaction[]
  categories: Category[]
  goals: Goal[]
  recurring: Recurring[]
  accounts: Account[]
  settings: Settings
}

export type PageId = 'home' | 'transactions' | 'recurring' | 'accounts' | 'categories' | 'budgets' | 'goals' | 'report' | 'settings' | 'help' | 'plans' | 'admin'
