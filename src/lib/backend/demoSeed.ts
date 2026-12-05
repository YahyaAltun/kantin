import { addDays, localDate, round2 } from '../format'
import { matchProducts, normalize } from '../search'
import type { Category, Order, OrderItem, Product, ProductRequest, SearchLog, Settings } from '../types'

export const DEMO_STUDENT = { id: 'demo-student', email: 'ogrenci@demo.kantin', name: 'Demo Öğrenci', role: 'customer' as const }
export const DEMO_ADMIN = { id: 'demo-admin', email: 'kantin@demo.kantin', name: 'Kantin', role: 'admin' as const }

export const defaultSettings = (): Settings => ({
  canteenName: 'Kampüs Kantin',
  acceptingOrders: true,
  closedMessage: 'Kantin şu an sipariş almıyor. Lütfen daha sonra tekrar dene.',
  slots: [
    { id: 's1', name: '1. Teneffüs', time: null, capacity: 40, active: true, sort: 1 },
    { id: 's2', name: '2. Teneffüs', time: null, capacity: 40, active: true, sort: 2 },
  ],
})

export const seedCategories = (): Category[] => [
  { id: 'c-sicak', name: 'Sıcak İçecekler', emoji: '☕', sort: 1 },
  { id: 'c-soguk', name: 'Soğuk İçecekler', emoji: '🥤', sort: 2 },
  { id: 'c-tost', name: 'Tost & Sandviç', emoji: '🥪', sort: 3 },
  { id: 'c-unlu', name: 'Unlu Mamuller', emoji: '🥐', sort: 4 },
  { id: 'c-atis', name: 'Atıştırmalık', emoji: '🍫', sort: 5 },
]

const extras = (id: string) => ({
  id: `${id}-ekstra`,
  name: 'Ekstra',
  required: false,
  multiple: true,
  choices: [
    { id: `${id}-domates`, name: 'Domates', priceDelta: 5 },
    { id: `${id}-biber`, name: 'Biber', priceDelta: 5 },
    { id: `${id}-kasar`, name: 'Ekstra kaşar', priceDelta: 15 },
  ],
})

let sortN = 0
const p = (
  id: string,
  categoryId: string,
  name: string,
  price: number,
  emoji: string,
  description = '',
  extra: Partial<Product> = {},
): Product => ({
  id,
  categoryId,
  name,
  description,
  price,
  emoji,
  imageUrl: null,
  available: true,
  active: true,
  options: [],
  sort: ++sortN,
  ...extra,
})

export const seedProducts = (): Product[] => {
  sortN = 0
  return [
    p('p-cay', 'c-sicak', 'Çay', 15, '🍵', 'İnce belli bardakta taze demlenmiş çay'),
    p('p-turk-kahvesi', 'c-sicak', 'Türk Kahvesi', 55, '☕', 'Yanında lokum ile', {
      options: [
        {
          id: 'tk-seker',
          name: 'Şeker',
          required: true,
          multiple: false,
          choices: [
            { id: 'tk-sade', name: 'Sade', priceDelta: 0 },
            { id: 'tk-az', name: 'Az şekerli', priceDelta: 0 },
            { id: 'tk-orta', name: 'Orta', priceDelta: 0 },
            { id: 'tk-sekerli', name: 'Şekerli', priceDelta: 0 },
          ],
        },
      ],
    }),
    p('p-filtre', 'c-sicak', 'Filtre Kahve', 65, '☕', '300 ml', {
      options: [
        {
          id: 'fk-sut',
          name: 'Süt',
          required: true,
          multiple: false,
          choices: [
            { id: 'fk-sutsuz', name: 'Sütsüz', priceDelta: 0 },
            { id: 'fk-sutlu', name: 'Sütlü', priceDelta: 5 },
          ],
        },
      ],
    }),
    p('p-sicak-cikolata', 'c-sicak', 'Sıcak Çikolata', 60, '🍫', ''),
    p('p-bitki', 'c-sicak', 'Bitki Çayı', 25, '🌿', 'Ihlamur, adaçayı veya yeşil çay'),
    p('p-ayran', 'c-soguk', 'Ayran', 25, '🥛', '300 ml'),
    p('p-su', 'c-soguk', 'Su', 10, '💧', '0,5 L'),
    p('p-meyve-suyu', 'c-soguk', 'Meyve Suyu', 35, '🧃', 'Vişne, şeftali veya karışık'),
    p('p-kola', 'c-soguk', 'Kola', 45, '🥤', '330 ml kutu'),
    p('p-ice-tea', 'c-soguk', 'Soğuk Çay', 45, '🍹', 'Şeftali veya limon aromalı'),
    p('p-kasarli-tost', 'c-tost', 'Kaşarlı Tost', 80, '🧀', 'Bol kaşarlı, kızarmış tost ekmeğinde', { options: [extras('kt')] }),
    p('p-karisik-tost', 'c-tost', 'Karışık Tost', 100, '🥪', 'Kaşar ve sucuk', { options: [extras('kr')] }),
    p('p-sucuklu-tost', 'c-tost', 'Sucuklu Tost', 110, '🥪', 'Bol sucuklu', { options: [extras('st')] }),
    p('p-ayvalik', 'c-tost', 'Ayvalık Tostu', 140, '🥖', 'Sucuk, kaşar, salam, turşu ve sos'),
    p('p-tavuklu', 'c-tost', 'Tavuklu Sandviç', 120, '🥖', 'Izgara tavuk, marul, domates'),
    p('p-simit', 'c-unlu', 'Simit', 20, '🥯', 'Günlük taze'),
    p('p-pogaca-peynir', 'c-unlu', 'Peynirli Poğaça', 25, '🥐', ''),
    p('p-pogaca-zeytin', 'c-unlu', 'Zeytinli Poğaça', 25, '🥐', ''),
    p('p-acma', 'c-unlu', 'Açma', 22, '🥐', ''),
    p('p-borek', 'c-unlu', 'Su Böreği', 70, '🥧', 'Porsiyon', { available: false }),
    p('p-cikolata', 'c-atis', 'Çikolata', 35, '🍫', ''),
    p('p-kek', 'c-atis', 'Kek', 30, '🧁', 'Kakaolu veya limonlu'),
    p('p-cips', 'c-atis', 'Cips', 40, '🥔', ''),
    p('p-kuruyemis', 'c-atis', 'Kuruyemiş', 50, '🥜', 'Karışık paket'),
  ]
}

// ---------- Rapor ekranı için örnek geçmiş (sadece demo modunda) ----------

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function weighted<T>(r: () => number, items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0)
  let x = r() * total
  for (const [v, w] of items) {
    x -= w
    if (x <= 0) return v
  }
  return items[items.length - 1][0]
}

const NAMES = ['Ece Y.', 'Mert A.', 'Zeynep K.', 'Can D.', 'Elif S.', 'Burak T.', 'Deniz Ö.', 'Selin B.', 'Emre G.', 'Ada Ç.', 'Kerem U.', 'İrem P.']

// Saat dilimlerinin ağırlıkları: sabah teneffüsü, öğle, öğleden sonra teneffüsü
const HOUR_WEIGHTS: [number, number][] = [
  [8, 3], [9, 10], [10, 16], [11, 7], [12, 22], [13, 14], [14, 9], [15, 11], [16, 4], [17, 2],
]

const POPULARITY: [string, number][] = [
  ['p-cay', 30], ['p-kasarli-tost', 22], ['p-simit', 18], ['p-karisik-tost', 16], ['p-ayran', 14],
  ['p-pogaca-peynir', 12], ['p-turk-kahvesi', 11], ['p-filtre', 10], ['p-su', 10], ['p-kola', 8],
  ['p-sucuklu-tost', 7], ['p-tavuklu', 6], ['p-meyve-suyu', 6], ['p-ice-tea', 5], ['p-pogaca-zeytin', 5],
  ['p-acma', 4], ['p-ayvalik', 4], ['p-cikolata', 4], ['p-kek', 3], ['p-cips', 3], ['p-sicak-cikolata', 3],
  ['p-bitki', 2], ['p-kuruyemis', 2], ['p-borek', 3],
]

const SEARCH_TERMS: [string, number][] = [
  ['tost', 20], ['Tost', 6], ['çay', 10], ['kahve', 12], ['Türk kahvesi', 5], ['turk kahvesi', 3],
  ['simit', 7], ['poğaça', 5], ['pogaca', 3], ['ayran', 4], ['sandviç', 4], ['kola', 3], ['börek', 4],
  ['tavuk', 3], ['çikolata', 3], ['kek', 2],
  // menüde olmayanlar
  ['hamburger', 9], ['Hamburger', 3], ['pizza', 7], ['soğuk kahve', 8], ['ice latte', 4], ['salata', 6],
  ['gözleme', 5], ['lahmacun', 4], ['çorba', 5], ['waffle', 3], ['smoothie', 2], ['protein bar', 3],
  ['enerji içeceği', 4], ['meyve', 2], ['makarna', 2],
]

const REQUEST_TERMS: [string, number][] = [
  ['hamburger', 6], ['soğuk kahve', 6], ['salata', 4], ['pizza', 3], ['gözleme', 3], ['çorba', 3], ['protein bar', 2],
]

function makeItems(r: () => number, products: Product[]): OrderItem[] {
  const byId = new Map(products.map((x) => [x.id, x]))
  const count = weighted(r, [[1, 5], [2, 4], [3, 1]])
  const items: OrderItem[] = []
  for (let i = 0; i < count; i++) {
    const prod = byId.get(weighted(r, POPULARITY))!
    if (items.some((x) => x.productId === prod.id)) continue
    const qty = weighted(r, [[1, 8], [2, 2]])
    const options = prod.options
      .filter((g) => g.required)
      .map((g) => {
        const c = g.choices[Math.floor(r() * g.choices.length)]
        return { groupId: g.id, groupName: g.name, choiceId: c.id, choiceName: c.name, priceDelta: c.priceDelta }
      })
    const unitPrice = round2(prod.price + options.reduce((s, o) => s + o.priceDelta, 0))
    items.push({ productId: prod.id, name: prod.name, qty, unitPrice, options, lineTotal: round2(unitPrice * qty) })
  }
  return items
}

export function seedHistory(products: Product[], categories: Category[], settings: Settings) {
  const r = rng(20261205)
  const now = new Date()
  const orders: Order[] = []
  const searchLogs: SearchLog[] = []
  const requests: ProductRequest[] = []
  const slotName = (id: string) => settings.slots.find((s) => s.id === id)?.name ?? id

  for (let back = 21; back >= 1; back--) {
    const day = addDays(now, -back)
    const dow = day.getDay()
    if (dow === 0 || dow === 6) continue
    const dateStr = localDate(day)
    const busy = dow === 1 || dow === 3 ? 1.2 : 1
    const n = Math.round((35 + r() * 30) * busy)
    let num = 0
    for (let i = 0; i < n; i++) {
      const hour = weighted(r, HOUR_WEIGHTS)
      const created = new Date(day)
      created.setHours(hour, Math.floor(r() * 60), Math.floor(r() * 60), 0)
      const items = makeItems(r, products)
      if (!items.length) continue
      const cancelled = r() < 0.05
      const card = r() < 0.6
      const slotId = hour < 12 ? 's1' : 's2'
      const mine = back <= 12 && i === 2 + (back % 9) && dow !== 5
      const iso = created.toISOString()
      orders.push({
        id: `h-${dateStr}-${i}`,
        number: ++num,
        code: String(1000 + Math.floor(r() * 9000)),
        userId: mine ? DEMO_STUDENT.id : `u-${Math.floor(r() * 400)}`,
        userName: mine ? DEMO_STUDENT.name : NAMES[Math.floor(r() * NAMES.length)],
        items,
        total: round2(items.reduce((s, x) => s + x.lineTotal, 0)),
        slotId,
        slotName: slotName(slotId),
        pickupDate: dateStr,
        paymentMethod: card ? 'card_demo' : 'pay_at_pickup',
        paymentStatus: card || !cancelled ? 'paid' : 'unpaid',
        status: cancelled ? 'cancelled' : 'delivered',
        note: '',
        createdAt: iso,
        updatedAt: iso,
      })
    }

    const sCount = 18 + Math.floor(r() * 18)
    for (let i = 0; i < sCount; i++) {
      const term = weighted(r, SEARCH_TERMS)
      const t = new Date(day)
      t.setHours(weighted(r, HOUR_WEIGHTS), Math.floor(r() * 60), 0, 0)
      const norm = normalize(term)
      searchLogs.push({
        id: `sl-${dateStr}-${i}`,
        term,
        normalized: norm,
        resultCount: matchProducts(term, products, categories).length,
        userId: null,
        createdAt: t.toISOString(),
      })
    }
    if (r() < 0.7) {
      const term = weighted(r, REQUEST_TERMS)
      const t = new Date(day)
      t.setHours(12, Math.floor(r() * 60), 0, 0)
      requests.push({ id: `pr-${dateStr}`, term, normalized: normalize(term), userId: null, createdAt: t.toISOString() })
    }
  }
  return { orders, searchLogs, requests }
}

/** Kantin ekranı boş görünmesin diye bugün için birkaç canlı sipariş */
export function seedToday(products: Product[], settings: Settings): Order[] {
  const r = rng(7)
  const today = localDate()
  const states: Order['status'][] = ['delivered', 'ready', 'preparing', 'preparing', 'received', 'received']
  const now = Date.now()
  return states.map((status, i) => {
    const items = makeItems(r, products).filter((x) => x.productId !== 'p-borek')
    const safeItems = items.length ? items : makeItems(r, products.filter((x) => x.available))
    const created = new Date(now - (states.length - i) * 4 * 60000).toISOString()
    const slotId = i < 4 ? 's1' : 's2'
    const card = i % 2 === 0
    return {
      id: `t-${today}-${i}`,
      number: i + 1,
      code: String(1000 + Math.floor(r() * 9000)),
      userId: `u-${Math.floor(r() * 400)}`,
      userName: NAMES[(i * 5) % NAMES.length],
      items: safeItems,
      total: round2(safeItems.reduce((s, x) => s + x.lineTotal, 0)),
      slotId,
      slotName: settings.slots.find((s) => s.id === slotId)?.name ?? slotId,
      pickupDate: today,
      paymentMethod: card ? 'card_demo' : 'pay_at_pickup',
      paymentStatus: card || status === 'delivered' ? 'paid' : 'unpaid',
      status,
      note: i === 4 ? 'Tost iyi kızarsın lütfen' : '',
      createdAt: created,
      updatedAt: created,
    }
  })
}
