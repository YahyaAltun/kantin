import type { OrderStatus, PaymentMethod } from './types'

const tlWhole = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })
const tlCents = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 15 → ₺15 · 17.5 → ₺17,50 */
export const formatTL = (n: number) => (Math.abs(n - Math.round(n)) < 0.005 ? tlWhole : tlCents).format(n)

export const round2 = (n: number) => Math.round(n * 100) / 100

export const orderNo = (n: number) => '#' + String(n).padStart(3, '0')

/** Yerel saate göre YYYY-MM-DD */
export function localDate(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function startOfDay(d: Date = new Date()): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function endOfDay(d: Date = new Date()): Date {
  const x = new Date(d)
  x.setHours(23, 59, 59, 999)
  return x
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: 'Alındı',
  preparing: 'Hazırlanıyor',
  ready: 'Hazır',
  delivered: 'Teslim edildi',
  cancelled: 'İptal edildi',
}

export const STATUS_STYLE: Record<OrderStatus, string> = {
  received: 'bg-sky-100 text-sky-800',
  preparing: 'bg-amber-100 text-amber-800',
  ready: 'bg-emerald-100 text-emerald-800',
  delivered: 'bg-stone-200 text-stone-700',
  cancelled: 'bg-rose-100 text-rose-700',
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  card_demo: 'Kartla ödendi (deneme)',
  pay_at_pickup: 'Teslimde ödenecek',
}

/** "10:30" saati bugün geçti mi? */
export function slotTimePassed(time: string | null, now: Date = new Date()): boolean {
  if (!time) return false
  const [h, m] = time.split(':').map(Number)
  const t = new Date(now)
  t.setHours(h, m, 0, 0)
  return now.getTime() > t.getTime()
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}
