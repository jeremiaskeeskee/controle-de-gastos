const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlCompact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })

export const money = (n: number) => brl.format(n)
export const moneyCompact = (n: number) => (Math.abs(n) >= 10000 ? brlCompact.format(n) : brl.format(n))

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

const pad = (n: number) => String(n).padStart(2, '0')

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => toISODate(new Date())

/** 'YYYY-MM' */
export const monthOf = (iso: string) => iso.slice(0, 7)
export const currentMonth = () => monthOf(today())

export const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export const daysInMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
const monthShortFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
export const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  const s = monthFmt.format(new Date(y, m - 1, 1))
  return s.charAt(0).toUpperCase() + s.slice(1)
}
export const monthShort = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return monthShortFmt.format(new Date(y, m - 1, 1)).replace('.', '')
}

const parseISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' })
const fullFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
export const dayLabel = (iso: string) => dayFmt.format(parseISO(iso)).replace('.', '')
export const fullDayLabel = (iso: string) => {
  const s = fullFmt.format(parseISO(iso))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const relativeDay = (iso: string) => {
  const diff = Math.round((parseISO(today()).getTime() - parseISO(iso).getTime()) / 86400000)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Ontem'
  if (diff === -1) return 'Amanhã'
  return dayLabel(iso)
}

export const greeting = () => {
  const h = new Date().getHours()
  if (h < 5) return 'Boa noite'
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

/**
 * Converte o que a pessoa digitou em número, no jeito brasileiro:
 * "1.234,56" → 1234.56 · "1.500" → 1500 · "12,5" → 12.5 · "R$ 2.000" → 2000 · "12.50" → 12.5
 * Valores são sempre positivos (o tipo receita/despesa define o sinal).
 */
/** Maior valor aceito num lançamento (R$ 9.999.999,99): evita números absurdos que quebram os gráficos */
export const MAX_AMOUNT = 9_999_999.99
export const clampAmount = (n: number) => Math.min(MAX_AMOUNT, Math.round(Math.abs(n) * 100) / 100)

export const parseMoney = (raw: string): number => {
  let s = raw.replace(/[^\d,.]/g, '')
  if (!s) return 0
  if (s.includes(',')) {
    // vírgula é o separador decimal; pontos são de milhar
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.500" ou "1.234.567": pontos de milhar
    s = s.replace(/\./g, '')
  } else {
    // "12.50": ponto como decimal; se houver vários pontos, só o último conta
    const last = s.lastIndexOf('.')
    if (last !== -1) s = s.slice(0, last).replace(/\./g, '') + '.' + s.slice(last + 1)
  }
  const n = parseFloat(s)
  return Number.isFinite(n) ? clampAmount(n) : 0
}

export const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0)

/** Valor para um campo de digitar: 600 → "600", 23.5 → "23,50" */
export const toMoneyInput = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ','))
