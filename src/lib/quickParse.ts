import type { Account, Category, Method, Transaction, TxType } from './types'
import { clampAmount, parseMoney, toISODate } from './format'

/* Lançamento rápido: transforma uma frase como "uber 23,50 ontem crédito" em uma transação.
   Funciona sem internet e sem IA: regras simples + o histórico da própria pessoa. */

export interface ParsedTx {
  amount: number
  description: string
  type: TxType
  date: string
  method: Method | null
  categoryId: string | null
  accountId: string | null
  /** "em 3x" → 3 parcelas */
  installments: number | null
}

/** Minúsculas e sem acento, para comparar "Salário" com "salario" */
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()

const METHOD_WORDS: [RegExp, Method][] = [
  [/\bpix\b/, 'Pix'],
  [/\b(cartao de )?credito\b|\bno cartao\b|\bcartao\b/, 'Cartão de crédito'],
  [/\b(cartao de )?debito\b/, 'Cartão de débito'],
  [/\bdinheiro\b|\bespecie\b|\bcash\b/, 'Dinheiro'],
  [/\bboleto\b/, 'Boleto'],
  [/\btransferencia\b|\bted\b|\bdoc\b/, 'Transferência'],
]

const INCOME_WORDS = /\b(recebi|ganhei|salario|freela|freelance|rendimento|rendimentos|juros|dividendos?|reembolso|vendi|venda|entrada|pagamento recebido|bonus|13o|decimo terceiro|ferias)\b/

/** Palavras que indicam uma categoria padrão (pelo nome da categoria) */
const KEYWORDS: [RegExp, string][] = [
  [/\b(uber|99|taxi|onibus|metro|gasolina|combustivel|posto|estacionamento|pedagio|passagem|bilhete|brt|trem|moto)\b/, 'transporte'],
  [/\b(ifood|restaurante|lanche|almoco|jantar|pizza|hamburguer|burger|cafe|bar|sushi|delivery|rappi|marmita|acai|sorvete|padoca)\b/, 'restaurantes'],
  [/\b(mercado|supermercado|padaria|feira|hortifruti|acougue|atacadao|assai|carrefour|compras do mes)\b/, 'mercado'],
  [/\b(aluguel|condominio|luz|agua|internet|gas|energia|iptu|enel|sabesp|reforma)\b/, 'moradia'],
  [/\b(farmacia|remedio|medico|consulta|academia|dentista|exame|hospital|plano de saude|terapia|psicologo|drogaria)\b/, 'saude'],
  [/\b(netflix|spotify|prime|disney|youtube|hbo|max|globoplay|assinatura|icloud|deezer|apple|google one|chatgpt)\b/, 'assinaturas'],
  [/\b(cinema|show|jogo|viagem|passeio|festa|balada|ingresso|steam|playstation|xbox|teatro|hotel|airbnb)\b/, 'lazer'],
  [/\b(curso|livro|faculdade|escola|aula|mensalidade|udemy|alura|material escolar|apostila)\b/, 'educacao'],
  [/\b(salario|holerite|contracheque|13o|decimo terceiro|ferias)\b/, 'salario'],
  [/\b(freela|freelance|projeto|job|cliente)\b/, 'freelas'],
  [/\b(rendimento|rendimentos|juros|dividendos?|cdb|tesouro|poupanca)\b/, 'rendimentos'],
]

/** Palavras que não fazem parte da descrição */
/** Palavras que nunca fazem parte da descrição (verbos de gasto, moeda e forma de pagamento) */
const FILLER = new Set(['reais', 'real', 'r$', 'rs', 'gastei', 'paguei', 'comprei', 'recebi', 'ganhei', 'via', 'cartao', 'credito', 'debito', 'pix', 'dinheiro', 'boleto', 'especie', 'transferencia', 'ted', 'doc', 'cash'])
/** Palavras de ligação: ficam no meio ("conta de luz"), mas saem das pontas ("uber no" → "uber") */
const LINKS = new Set(['no', 'na', 'nos', 'nas', 'de', 'do', 'da', 'dos', 'das', 'com', 'em', 'pelo', 'pela', 'pro', 'pra', 'para', 'o', 'a', 'os', 'as', 'um', 'uma', 'e', 'por'])
/** Siglas que ficam em maiúsculas na descrição */
const ACRONYMS = new Set(['iptu', 'ipva', 'iof', 'irpf', 'inss', 'fgts', 'mei', 'cdb', 'lci', 'lca', 'tv', 'gnv', 'sus', 'cnh', 'dpvat', 'pis'])

const WEEKDAYS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']

const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  return toISODate(new Date(y, m - 1, d + n))
}

/** Lê a data da frase e devolve o texto sem ela */
function takeDate(text: string, todayISO: string): { date: string; rest: string } {
  const rules: [RegExp, (m: RegExpMatchArray) => string | null][] = [
    [/\banteontem\b/, () => addDays(todayISO, -2)],
    [/\bontem\b/, () => addDays(todayISO, -1)],
    [/\bamanha\b/, () => addDays(todayISO, 1)],
    [/\bhoje\b/, () => todayISO],
    [
      // 05/12, 5/12/2026, 5/12/26
      /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/,
      (m) => {
        const [y] = todayISO.split('-').map(Number)
        const year = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : y
        const d = new Date(year, Number(m[2]) - 1, Number(m[1]))
        return d.getMonth() === Number(m[2]) - 1 ? toISODate(d) : null
      },
    ],
    [
      // "dia 5": dia deste mês (ou do mês passado, se ainda não chegou)
      /\bdia (\d{1,2})\b/,
      (m) => {
        const [y, mo] = todayISO.split('-').map(Number)
        const day = Number(m[1])
        if (day < 1 || day > 31) return null
        const thisMonth = new Date(y, mo - 1, day)
        if (thisMonth.getMonth() !== mo - 1) return null
        const iso = toISODate(thisMonth)
        if (iso <= todayISO) return iso
        // Ainda não chegou: mês passado (se ele não tem esse dia, o último dia dele, ex.: 31 → 30/11)
        return toISODate(new Date(y, mo - 2, Math.min(day, new Date(y, mo - 1, 0).getDate())))
      },
    ],
    [
      // "segunda", "sexta-feira": o último dia da semana com esse nome (hoje conta)
      new RegExp(`\\b(${WEEKDAYS.join('|')})(-feira)?\\b`),
      (m) => {
        const target = WEEKDAYS.indexOf(m[1])
        const [y, mo, d] = todayISO.split('-').map(Number)
        const diff = (new Date(y, mo - 1, d).getDay() - target + 7) % 7
        return addDays(todayISO, -diff)
      },
    ],
  ]
  for (const [re, fn] of rules) {
    const m = text.match(re)
    if (!m) continue
    const date = fn(m)
    if (date) return { date, rest: text.replace(m[0], ' ') }
  }
  return { date: todayISO, rest: text }
}

/** Lê o valor e as parcelas ("12x", "em 3 vezes") */
function takeAmount(text: string): { amount: number; installments: number | null; rest: string } {
  let rest = text
  let installments: number | null = null
  const inst = rest.match(/\b(?:em\s+)?(\d{1,2})\s*(?:x|vezes)\b/)
  if (inst && Number(inst[1]) >= 2) {
    installments = Math.min(48, Number(inst[1]))
    rest = rest.replace(inst[0], ' ')
  }
  // R$ 1.234,56 · 45,90 · 45.90 · 45 · 1.200 · 1k
  const m = rest.match(/(?:r\$\s*)?(\d+(?:[.,]\d+)*)(\s*k\b)?/)
  if (!m) return { amount: 0, installments, rest }
  const amount = parseMoney(m[1]) * (m[2] ? 1000 : 1)
  return { amount: clampAmount(amount), installments, rest: rest.replace(m[0], ' ') }
}

/** Categoria mais usada em lançamentos passados com a mesma descrição */
export function learnCategory(description: string, type: TxType, history: Transaction[]): string | null {
  const key = normalize(description)
  if (!key) return null
  const first = key.split(' ')[0]
  const exact = new Map<string, number>()
  const partial = new Map<string, number>()
  for (const t of history) {
    if (!t.categoryId || t.type !== type || t.goalId) continue
    const d = normalize(t.description).replace(/\s*\(\d+\/\d+\)$/, '')
    if (d === key) exact.set(t.categoryId, (exact.get(t.categoryId) ?? 0) + 1)
    else if (first.length >= 3 && d.split(' ')[0] === first) partial.set(t.categoryId, (partial.get(t.categoryId) ?? 0) + 1)
  }
  const best = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  return best(exact) ?? best(partial)
}

export function parseQuick(input: string, ctx: { categories: Category[]; accounts: Account[]; history: Transaction[]; today: string }): ParsedTx {
  let text = ` ${normalize(input).replace(/[!?;:()"']/g, ' ')} `
  const startsPositive = /^\s*\+/.test(input)

  const { date, rest: afterDate } = takeDate(text, ctx.today)
  text = afterDate
  const { amount, installments, rest: afterAmount } = takeAmount(text)
  // Vírgulas e pontos que sobraram são pontuação ("uber, ontem")
  text = ` ${afterAmount.replace(/[.,]/g, ' ')} `

  let method: Method | null = null
  for (const [re, m] of METHOD_WORDS) {
    if (re.test(text)) {
      method = m
      break
    }
  }
  // "débito" também casa com a regra de crédito por causa de "cartao": checa débito primeiro se estiver escrito
  if (/\bdebito\b/.test(text)) method = 'Cartão de débito'

  // Conta citada pelo nome ("carteira", "nubank", "inter")
  let accountId: string | null = null
  for (const a of ctx.accounts) {
    const name = normalize(a.name)
    const words = name.split(/\s+/).filter((w) => w.length >= 4 && !['conta', 'cartao', 'credito', 'debito', 'principal'].includes(w))
    if ((name.length >= 4 && text.includes(` ${name} `)) || words.some((w) => text.includes(` ${w} `))) {
      accountId = a.id
      for (const w of [name, ...words]) text = text.replace(` ${w} `, ' ')
      break
    }
  }

  const type: TxType = startsPositive || INCOME_WORDS.test(text) ? 'income' : 'expense'

  // Descrição: o que sobrou, sem palavras de ligação
  const words = text
    .replace(/[+]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w))
  while (words.length && LINKS.has(words[0])) words.shift()
  while (words.length && LINKS.has(words[words.length - 1])) words.pop()
  // Mantém a grafia original (com acentos), percorrendo o texto digitado na mesma ordem
  const clean = (w: string) => normalize(w).replace(/[.,!?;:()"']/g, '')
  const original: string[] = []
  let j = 0
  for (const raw of input.split(/\s+/)) {
    const w = raw.replace(/^[+("']+|[.,!?;:()"']+$/g, '')
    if (w && j < words.length && clean(w) === words[j]) {
      original.push(ACRONYMS.has(words[j]) ? w.toUpperCase() : w)
      j++
    }
  }
  let description = original.join(' ').trim()
  description = description.charAt(0).toUpperCase() + description.slice(1)

  // Categoria: 1) nome da categoria na frase, 2) histórico, 3) palavras-chave
  const cats = ctx.categories.filter((c) => c.type === type)
  const byName = (n: string) => cats.find((c) => normalize(c.name) === n)?.id ?? null
  let categoryId: string | null = null
  for (const c of cats) {
    const n = normalize(c.name)
    if (n.length >= 3 && ` ${words.join(' ')} `.includes(` ${n} `)) {
      categoryId = c.id
      break
    }
  }
  categoryId ??= learnCategory(description, type, ctx.history)
  if (!categoryId) {
    const all = ` ${words.join(' ')} `
    for (const [re, name] of KEYWORDS) {
      if (re.test(all) && byName(name)) {
        categoryId = byName(name)
        break
      }
    }
  }

  if (!description && categoryId) description = cats.find((c) => c.id === categoryId)?.name ?? ''

  return { amount, description, type, date, method, categoryId, accountId, installments: type === 'expense' ? installments : null }
}

/**
 * Completa o que a frase não disse: a forma de pagamento usada da última vez nessa descrição
 * (ou Pix), e a conta certa (o cartão, se pagou no crédito).
 */
export function fillDefaults(p: ParsedTx, ctx: { accounts: Account[]; history: Transaction[] }): ParsedTx & { method: Method; accountId: string | null } {
  const isCardAcc = (a: Account) => !!a.closingDay && !!a.dueDay
  const key = normalize(p.description)
  const last = key ? ctx.history.filter((t) => normalize(t.description) === key).sort((a, b) => b.date.localeCompare(a.date))[0] : undefined
  const chosen = p.accountId ? ctx.accounts.find((a) => a.id === p.accountId) : undefined
  // Parcelado quase sempre é no cartão de crédito
  const method: Method = p.method ?? (chosen && isCardAcc(chosen) ? 'Cartão de crédito' : p.installments && p.installments > 1 ? 'Cartão de crédito' : (last?.method ?? 'Pix'))
  let accountId = p.accountId
  if (!accountId) {
    const card = ctx.accounts.find(isCardAcc)
    if (method === 'Cartão de crédito' && card) accountId = card.id
    else if (last?.accountId && ctx.accounts.some((a) => a.id === last.accountId && (method === 'Cartão de crédito' || !isCardAcc(a)))) accountId = last.accountId
    else accountId = ctx.accounts.find((a) => !isCardAcc(a))?.id ?? ctx.accounts[0]?.id ?? null
  }
  return { ...p, method, accountId }
}
