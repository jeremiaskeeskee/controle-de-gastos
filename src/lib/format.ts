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

/** Converte "1.234,56" / "1234.56" / "R$ 12" em número */
export const parseMoney = (raw: string): number => {
  let s = raw.replace(/[^\d,.-]/g, '')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  const n = parseFloat(s)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}

export const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0)
