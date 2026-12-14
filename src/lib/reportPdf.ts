import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

export interface ReportPdfData {
  year: number
  owner: string
  income: number
  expense: number
  saved: number
  balance: number
  avgExpense: number
  months: { label: string; income: number; expense: number; saved: number; balance: number }[]
  categories: { name: string; value: number; pct: number }[]
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
// As fontes padrão do PDF não têm o espaço especial nem o sinal de menos tipográfico do Intl
const money = (n: number) => brl.format(n).replace(/ /g, ' ').replace(/−/g, '-')

// Emojis e símbolos fora do alfabeto latino não existem nas fontes padrão do PDF
const plain = (s: string) => s.replace(/[^\u0020-\u00ff]/gu, '').replace(/\s+/g, ' ').trim()

const INK = [40, 40, 40] as const
const MUTED = [120, 120, 120] as const
const POS = [30, 130, 80] as const
const NEG = [200, 60, 60] as const
const ACCENT = [109, 92, 232] as const

/** Gera o relatório anual como um arquivo PDF de verdade e baixa no aparelho.
 *  Funciona também onde "Imprimir" não existe (navegador do WhatsApp/Instagram, app instalado no iPhone). */
export function downloadReportPdf(d: ReportPdfData) {
  buildReportPdf(d).save(`caderno-relatorio-${d.year}.pdf`)
}

/** Monta o documento (separado do download para poder ser testado) */
export function buildReportPdf(d: ReportPdfData) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const M = 16

  // Cabeçalho
  doc.setFillColor(...ACCENT)
  doc.rect(0, 0, W, 4, 'F')
  doc.setTextColor(...INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text(`Relatório de ${d.year}`, M, 22)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...MUTED)
  doc.text(`${plain(d.owner) || 'Meu Caderno'} · gerado em ${new Date().toLocaleDateString('pt-BR')}`, M, 29)

  // Resumo em 4 caixas
  const stats: [string, string, readonly [number, number, number]][] = [
    ['Receitas no ano', money(d.income), INK],
    ['Despesas no ano', money(d.expense), INK],
    ['Guardado em metas', money(d.saved), INK],
    ['Saldo livre do ano', money(d.balance), d.balance >= 0 ? POS : NEG],
  ]
  const gap = 4
  const bw = (W - M * 2 - gap * 3) / 4
  stats.forEach(([label, value, color], i) => {
    const x = M + i * (bw + gap)
    doc.setDrawColor(225, 225, 225)
    doc.roundedRect(x, 36, bw, 20, 2, 2, 'S')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text(label, x + 3, 42)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...color)
    doc.text(value, x + 3, 50)
    doc.setFont('helvetica', 'normal')
  })

  // Tabela mês a mês
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...INK)
  doc.text('Mês a mês', M, 68)
  autoTable(doc, {
    startY: 72,
    margin: { left: M, right: M },
    head: [['Mês', 'Receitas', 'Despesas', 'Guardado', 'Saldo livre']],
    body: d.months.map((m) => [m.label, money(m.income), money(m.expense), money(m.saved), money(m.balance)]),
    foot: [['Total', money(d.income), money(d.expense), money(d.saved), money(d.balance)]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9.5, textColor: [...INK], cellPadding: { top: 2, bottom: 2, left: 2, right: 2 } },
    headStyles: { textColor: [...MUTED], fontStyle: 'normal', fontSize: 8.5, lineWidth: { bottom: 0.3 }, lineColor: [210, 210, 210] },
    footStyles: { fontStyle: 'bold', lineWidth: { top: 0.3 }, lineColor: [210, 210, 210] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    didParseCell: (c) => {
      if (c.column.index > 0 && c.section !== 'body') c.cell.styles.halign = 'right'
      if (c.column.index === 4 && c.section !== 'head') {
        const v = c.section === 'foot' ? d.balance : d.months[c.row.index]?.balance ?? 0
        if (v > 0) c.cell.styles.textColor = [...POS]
        if (v < 0) c.cell.styles.textColor = [...NEG]
      }
    },
  })

  // Maiores gastos por categoria
  const afterTable = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...INK)
  doc.text('Maiores gastos do ano', M, afterTable + 14)
  if (d.categories.length === 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(...MUTED)
    doc.text('Sem despesas neste ano.', M, afterTable + 22)
  } else {
    autoTable(doc, {
      startY: afterTable + 18,
      margin: { left: M, right: M },
      head: [['Categoria', '% das despesas', 'Total']],
      body: d.categories.map((c) => [plain(c.name) || 'Sem nome', `${c.pct}%`, money(c.value)]),
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 9.5, textColor: [...INK], cellPadding: 2 },
      headStyles: { textColor: [...MUTED], fontStyle: 'normal', fontSize: 8.5, lineWidth: { bottom: 0.3 }, lineColor: [210, 210, 210] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
      didParseCell: (c) => {
        if (c.section === 'head' && c.column.index > 0) c.cell.styles.halign = 'right'
      },
    })
  }

  // Rodapé
  const H = doc.internal.pageSize.getHeight()
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text('Caderno · caderno-financas.vercel.app', M, H - 10)

  return doc
}
