import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { round2 } from '../lib/format'
import type { OrderItem, PaymentMethod, Product, SelectedOption } from '../lib/types'

export interface CartLine {
  key: string
  productId: string
  qty: number
  /** grupId → seçilen seçenek id'leri */
  choices: Record<string, string[]>
}

export interface Checkout {
  slotId: string
  note: string
  paymentMethod: PaymentMethod
}

/** Sepet satırının menüdeki güncel haliyle birleşmiş görünümü */
export interface ResolvedLine extends CartLine {
  product: Product | null
  options: SelectedOption[]
  unitPrice: number
  lineTotal: number
  problem: string | null
}

interface CartState {
  lines: CartLine[]
  count: number
  add(productId: string, choices: Record<string, string[]>, qty?: number): void
  setQty(key: string, qty: number): void
  remove(key: string): void
  clear(): void
  loadFromOrder(items: OrderItem[], products: Product[]): number
  checkout: Checkout | null
  setCheckout(c: Checkout | null): void
}

const CART_KEY = 'kantin.cart'
const CHECKOUT_KEY = 'kantin.checkout'

const CartContext = createContext<CartState | null>(null)

const lineKey = (productId: string, choices: Record<string, string[]>) =>
  productId +
  '|' +
  Object.keys(choices)
    .sort()
    .map((g) => `${g}:${[...choices[g]].sort().join(',')}`)
    .join(';')

function read<T>(key: string, fallback: T, storage: Storage = localStorage): T {
  try {
    const raw = storage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => read(CART_KEY, []))
  const [checkout, setCheckoutState] = useState<Checkout | null>(() => read(CHECKOUT_KEY, null, sessionStorage))

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(lines))
  }, [lines])

  const setCheckout = useCallback((c: Checkout | null) => {
    setCheckoutState(c)
    if (c) sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify(c))
    else sessionStorage.removeItem(CHECKOUT_KEY)
  }, [])

  const add = useCallback((productId: string, choices: Record<string, string[]>, qty = 1) => {
    const key = lineKey(productId, choices)
    setLines((ls) => {
      const ex = ls.find((l) => l.key === key)
      if (ex) return ls.map((l) => (l.key === key ? { ...l, qty: Math.min(20, l.qty + qty) } : l))
      return [...ls, { key, productId, qty, choices }]
    })
  }, [])

  const setQty = useCallback((key: string, qty: number) => {
    setLines((ls) => (qty <= 0 ? ls.filter((l) => l.key !== key) : ls.map((l) => (l.key === key ? { ...l, qty: Math.min(20, qty) } : l))))
  }, [])

  const remove = useCallback((key: string) => setLines((ls) => ls.filter((l) => l.key !== key)), [])
  const clear = useCallback(() => setLines([]), [])

  /** "Tekrar sipariş ver": eski siparişteki ürünleri sepete ekler, eklenebilen ürün sayısını döner */
  const loadFromOrder = useCallback(
    (items: OrderItem[], products: Product[]) => {
      let added = 0
      for (const it of items) {
        const p = products.find((x) => x.id === it.productId && x.active && x.available)
        if (!p) continue
        const choices: Record<string, string[]> = {}
        for (const o of it.options) {
          if (!p.options.some((g) => g.id === o.groupId && g.choices.some((c) => c.id === o.choiceId))) continue
          ;(choices[o.groupId] ??= []).push(o.choiceId)
        }
        add(p.id, choices, it.qty)
        added++
      }
      return added
    },
    [add],
  )

  const value = useMemo<CartState>(
    () => ({
      lines,
      count: lines.reduce((s, l) => s + l.qty, 0),
      add,
      setQty,
      remove,
      clear,
      loadFromOrder,
      checkout,
      setCheckout,
    }),
    [lines, add, setQty, remove, clear, loadFromOrder, checkout, setCheckout],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const c = useContext(CartContext)
  if (!c) throw new Error('CartProvider eksik')
  return c
}

/** Sepeti güncel menü fiyatlarıyla eşleştirir; tükenen/kalkan ürünleri işaretler. */
export function resolveLines(lines: CartLine[], products: Product[]): ResolvedLine[] {
  return lines.map((l) => {
    const product = products.find((p) => p.id === l.productId) ?? null
    if (!product || !product.active) {
      return { ...l, product, options: [], unitPrice: 0, lineTotal: 0, problem: 'Artık menüde yok' }
    }
    const options: SelectedOption[] = []
    let problem: string | null = product.available ? null : 'Tükendi'
    for (const g of product.options) {
      const sel = l.choices[g.id] ?? []
      if (g.required && sel.length === 0) problem ??= `${g.name} seçilmeli`
      for (const cid of sel) {
        const c = g.choices.find((x) => x.id === cid)
        if (c) options.push({ groupId: g.id, groupName: g.name, choiceId: c.id, choiceName: c.name, priceDelta: c.priceDelta })
        else problem ??= 'Seçenekler değişti'
      }
    }
    const unitPrice = round2(product.price + options.reduce((s, o) => s + o.priceDelta, 0))
    return { ...l, product, options, unitPrice, lineTotal: round2(unitPrice * l.qty), problem }
  })
}
