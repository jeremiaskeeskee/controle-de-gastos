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
}

export interface AppState {
  version: 1
  transactions: Transaction[]
  categories: Category[]
  goals: Goal[]
  settings: Settings
}

export type PageId = 'home' | 'transactions' | 'categories' | 'budgets' | 'goals' | 'settings'
