import { useEffect } from 'react'
import type { AppState } from './types'
import { dueLabel, upcomingBills } from './insights'
import { money, today } from './format'

/* Lembretes de contas a vencer pelo sistema de notificações do navegador.
   Sem servidor, o aviso aparece quando o app está aberto (ou em uma aba em segundo plano):
   ao abrir e a cada 30 minutos. Cada conta avisa no máximo uma vez por dia. */

const SENT_KEY = 'caderno:avisos'

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

/** Pede permissão (precisa ser chamado num clique). Devolve true se foi concedida. */
export async function askNotificationPermission(): Promise<boolean> {
  if (!notificationsSupported()) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  return (await Notification.requestPermission()) === 'granted'
}

function readSent(): { date: string; keys: string[] } {
  try {
    const raw = JSON.parse(localStorage.getItem(SENT_KEY) ?? 'null') as { date?: string; keys?: string[] } | null
    if (raw?.date === today() && Array.isArray(raw.keys)) return { date: raw.date, keys: raw.keys }
  } catch {
    /* ignora */
  }
  return { date: today(), keys: [] }
}

async function show(title: string, body: string, tag: string) {
  const opts: NotificationOptions = { body, tag, icon: './icons/icon-192.png', badge: './icons/icon-192.png' }
  // No celular (Android) só funciona pelo service worker; no computador o jeito simples também serve
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
  if (reg) await reg.showNotification(title, opts)
  else new Notification(title, opts)
}

export async function notifyBills(state: AppState) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  const sent = readSent()
  // Avisa o que vence hoje, amanhã ou já venceu
  const due = upcomingBills(state, today(), 1).filter((b) => !sent.keys.includes(b.key))
  if (due.length === 0) return
  try {
    if (due.length === 1) {
      const b = due[0]
      await show(`${b.title}: ${money(b.amount)}`, `${dueLabel(b.days)}. Toque para abrir o Caderno.`, b.key)
    } else {
      const total = due.reduce((s, b) => s + b.amount, 0)
      await show(`${due.length} contas para pagar (${money(total)})`, due.map((b) => `${b.title} · ${dueLabel(b.days).toLowerCase()}`).join('\n'), 'caderno-contas')
    }
    localStorage.setItem(SENT_KEY, JSON.stringify({ date: sent.date, keys: [...sent.keys, ...due.map((b) => b.key)] }))
  } catch {
    /* notificação bloqueada pelo sistema: o aviso continua aparecendo na Visão geral */
  }
}

/** Liga os lembretes enquanto o app estiver aberto */
export function useBillNotifications(state: AppState, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    void notifyBills(state)
    const id = setInterval(() => void notifyBills(state), 30 * 60 * 1000)
    return () => clearInterval(id)
    // Reavalia quando os dados mudam (ex.: pagou uma conta, ela não deve mais avisar)
  }, [state, enabled])
}
