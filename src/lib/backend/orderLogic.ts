import { round2, slotTimePassed } from '../format'
import type { OrderItem, PlaceOrderInput, Product, SelectedOption, Settings } from '../types'
import { AppError } from './types'

/**
 * Siparişin tutarını menüdeki güncel fiyatlardan hesaplar ve kuralları kontrol eder.
 * (Supabase tarafında aynı kontrolleri veritabanı fonksiyonu yapar; fiyatlar istemciden alınmaz.)
 */
export function buildOrderItems(input: PlaceOrderInput, products: Product[]): { items: OrderItem[]; total: number } {
  if (!input.items.length) throw new AppError('Sepetin boş.')
  const byId = new Map(products.map((p) => [p.id, p]))
  const items: OrderItem[] = input.items.map((it) => {
    const p = byId.get(it.productId)
    if (!p || !p.active) throw new AppError('Sepetindeki bir ürün artık menüde yok. Sepeti kontrol et.')
    if (!p.available) throw new AppError(`"${p.name}" tükendi. Sepetten çıkarıp tekrar dene.`)
    if (!Number.isInteger(it.qty) || it.qty < 1 || it.qty > 20) throw new AppError('Geçersiz adet.')

    const options: SelectedOption[] = []
    for (const g of p.options) {
      const sel = it.options.find((o) => o.groupId === g.id)?.choiceIds ?? []
      if (g.required && sel.length === 0) throw new AppError(`"${p.name}" için ${g.name} seçmelisin.`)
      if (!g.multiple && sel.length > 1) throw new AppError(`"${p.name}" için tek ${g.name} seçebilirsin.`)
      for (const cid of sel) {
        const c = g.choices.find((x) => x.id === cid)
        if (!c) throw new AppError(`"${p.name}" seçenekleri değişmiş. Ürünü sepetten çıkarıp tekrar ekle.`)
        options.push({ groupId: g.id, groupName: g.name, choiceId: c.id, choiceName: c.name, priceDelta: c.priceDelta })
      }
    }
    const unitPrice = round2(p.price + options.reduce((s, o) => s + o.priceDelta, 0))
    return { productId: p.id, name: p.name, qty: it.qty, unitPrice, options, lineTotal: round2(unitPrice * it.qty) }
  })
  return { items, total: round2(items.reduce((s, i) => s + i.lineTotal, 0)) }
}

export function checkSlot(settings: Settings, slotId: string, used: number, now = new Date()) {
  if (!settings.acceptingOrders) throw new AppError(settings.closedMessage || 'Kantin şu an sipariş almıyor.')
  const slot = settings.slots.find((s) => s.id === slotId)
  if (!slot || !slot.active) throw new AppError('Seçtiğin teslim zamanı artık geçerli değil.')
  if (slotTimePassed(slot.time, now)) throw new AppError(`${slot.name} için sipariş süresi geçti.`)
  if (used >= slot.capacity) throw new AppError(`${slot.name} doldu. Başka bir teslim zamanı seç.`)
  return slot
}

export const randomCode = () => String(Math.floor(1000 + Math.random() * 9000))
