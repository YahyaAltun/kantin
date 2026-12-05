import { localDate, round2, uid } from '../format'
import type {
  Category,
  DateRange,
  Order,
  OrderStatus,
  Product,
  ProductRequest,
  Role,
  SearchLog,
  Settings,
  Topic,
  User,
} from '../types'
import { buildOrderItems, checkSlot, randomCode } from './orderLogic'
import { AppError, type Backend } from './types'
import {
  DEMO_ADMIN,
  DEMO_STUDENT,
  defaultSettings,
  seedCategories,
  seedHistory,
  seedProducts,
  seedToday,
} from './demoSeed'

/**
 * DEMO veritabanı: tüm veriler bu tarayıcının localStorage'ında durur.
 * Aynı cihazda bir sekmede kantin, diğerinde öğrenci açılırsa siparişler canlı akar.
 * Farklı cihazlar birbirinin verisini GÖRMEZ — bunun için Supabase modu gerekir.
 */

interface StoredUser extends User {
  passwordHash: string | null
}

interface DB {
  version: 1
  users: StoredUser[]
  settings: Settings
  categories: Category[]
  products: Product[]
  orders: Order[]
  searchLogs: SearchLog[]
  requests: ProductRequest[]
}

const DB_KEY = 'kantin.demo.db.v1'
const SESSION_KEY = 'kantin.demo.session'

function freshDB(withHistory: boolean): DB {
  const settings = defaultSettings()
  const categories = seedCategories()
  const products = seedProducts()
  const db: DB = {
    version: 1,
    users: [
      { ...DEMO_STUDENT, passwordHash: null },
      { ...DEMO_ADMIN, passwordHash: null },
    ],
    settings,
    categories,
    products,
    orders: [],
    searchLogs: [],
    requests: [],
  }
  if (withHistory) {
    const h = seedHistory(products, categories, settings)
    db.orders = [...h.orders, ...seedToday(products, settings)]
    db.searchLogs = h.searchLogs
    db.requests = h.requests
  }
  return db
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

const inRange = (iso: string, r: DateRange) => iso >= r.from && iso <= r.to

export function createDemoBackend(): Backend {
  let db: DB = load()
  const listeners = new Map<Topic, Set<() => void>>()
  const authListeners = new Set<(u: User | null) => void>()

  function load(): DB {
    try {
      const raw = localStorage.getItem(DB_KEY)
      if (raw) return JSON.parse(raw) as DB
    } catch {
      /* bozuk veri: sıfırdan oluştur */
    }
    const d = freshDB(true)
    localStorage.setItem(DB_KEY, JSON.stringify(d))
    return d
  }

  function save(...topics: Topic[]) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db))
    } catch {
      throw new AppError('Tarayıcı hafızası doldu. Ayarlardan demo verisini sıfırlayabilir veya daha küçük fotoğraf kullanabilirsin.')
    }
    topics.forEach(emit)
  }

  function emit(topic: Topic) {
    listeners.get(topic)?.forEach((cb) => cb())
  }

  // Başka sekmede yapılan değişiklikleri yakala
  window.addEventListener('storage', (e) => {
    if (e.key === DB_KEY) {
      db = load()
      ;(['orders', 'menu', 'settings'] as Topic[]).forEach(emit)
    }
  })

  // Oturum her sekmeye ayrı tutulur (sessionStorage): böylece aynı tarayıcıda bir sekme
  // kantin, diğeri öğrenci olabilir. Yeni açılan sekme son oturumla başlar.
  if (!sessionStorage.getItem(SESSION_KEY)) {
    const last = localStorage.getItem(SESSION_KEY)
    if (last) sessionStorage.setItem(SESSION_KEY, last)
  }

  function currentUserSync(): User | null {
    const id = sessionStorage.getItem(SESSION_KEY)
    const u = db.users.find((x) => x.id === id)
    return u ? publicUser(u) : null
  }

  const publicUser = (u: StoredUser): User => ({ id: u.id, email: u.email, name: u.name, role: u.role })

  function setSession(u: StoredUser | null) {
    if (u) {
      sessionStorage.setItem(SESSION_KEY, u.id)
      localStorage.setItem(SESSION_KEY, u.id)
    } else {
      sessionStorage.removeItem(SESSION_KEY)
      localStorage.removeItem(SESSION_KEY)
    }
    const pu = u ? publicUser(u) : null
    authListeners.forEach((cb) => cb(pu))
    return pu
  }

  function requireUser(): User {
    const u = currentUserSync()
    if (!u) throw new AppError('Devam etmek için giriş yapmalısın.')
    return u
  }

  function requireAdmin(): User {
    const u = requireUser()
    if (u.role !== 'admin') throw new AppError('Bu işlem için kantin hesabı gerekir.')
    return u
  }

  function slotUsage(date: string): Record<string, number> {
    const usage: Record<string, number> = {}
    for (const o of db.orders) {
      if (o.pickupDate === date && o.status !== 'cancelled') usage[o.slotId] = (usage[o.slotId] ?? 0) + 1
    }
    return usage
  }

  const clone = <T,>(x: T): T => structuredClone(x)

  return {
    mode: 'demo',

    async getCurrentUser() {
      return currentUserSync()
    },
    onAuthChange(cb) {
      authListeners.add(cb)
      return () => authListeners.delete(cb)
    },
    async signIn(email, password) {
      const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
      if (!u || !u.passwordHash || u.passwordHash !== (await sha256(password))) {
        throw new AppError('E-posta veya şifre hatalı.')
      }
      return setSession(u)!
    },
    async signUp(name, email, password) {
      const e = email.trim().toLowerCase()
      if (db.users.some((x) => x.email.toLowerCase() === e)) throw new AppError('Bu e-posta ile zaten bir hesap var.')
      const u: StoredUser = { id: uid(), email: e, name: name.trim(), role: 'customer', passwordHash: await sha256(password) }
      db.users.push(u)
      save()
      return setSession(u)!
    },
    async signOut() {
      setSession(null)
    },
    async resetPassword() {
      throw new AppError('Demo modunda şifre sıfırlama yok. Yeni bir hesap açabilir veya demo hesabıyla girebilirsin.')
    },
    async demoSignIn(role: Role) {
      const u = db.users.find((x) => x.id === (role === 'admin' ? DEMO_ADMIN.id : DEMO_STUDENT.id))!
      return setSession(u)!
    },

    async getSettings() {
      return clone(db.settings)
    },
    async saveSettings(s) {
      requireAdmin()
      db.settings = clone(s)
      save('settings')
    },

    async listCategories() {
      return clone([...db.categories].sort((a, b) => a.sort - b.sort))
    },
    async saveCategory(c) {
      requireAdmin()
      const cat: Category = { ...c, id: c.id ?? uid() }
      const i = db.categories.findIndex((x) => x.id === cat.id)
      if (i >= 0) db.categories[i] = cat
      else db.categories.push(cat)
      save('menu')
      return clone(cat)
    },
    async deleteCategory(id) {
      requireAdmin()
      db.categories = db.categories.filter((x) => x.id !== id)
      db.products = db.products.map((p) => (p.categoryId === id ? { ...p, categoryId: null } : p))
      save('menu')
    },
    async listProducts() {
      return clone([...db.products].sort((a, b) => a.sort - b.sort))
    },
    async saveProduct(p) {
      requireAdmin()
      const prod: Product = { ...p, id: p.id ?? uid(), price: round2(p.price) }
      const i = db.products.findIndex((x) => x.id === prod.id)
      if (i >= 0) db.products[i] = prod
      else db.products.push(prod)
      save('menu')
      return clone(prod)
    },
    async deleteProduct(id) {
      requireAdmin()
      db.products = db.products.filter((x) => x.id !== id)
      save('menu')
    },
    async uploadImage(file) {
      // Demo: fotoğraf küçültülüp tarayıcıda saklanır
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new AppError('Fotoğraf okunamadı.'))
        reader.readAsDataURL(file)
      })
    },

    async getSlotUsage(date) {
      return slotUsage(date)
    },
    async placeOrder(input) {
      const user = requireUser()
      const today = localDate()
      const slot = checkSlot(db.settings, input.slotId, slotUsage(today)[input.slotId] ?? 0)
      const { items, total } = buildOrderItems(input, db.products)
      const number = db.orders.filter((o) => o.pickupDate === today).reduce((m, o) => Math.max(m, o.number), 0) + 1
      const nowIso = new Date().toISOString()
      const order: Order = {
        id: uid(),
        number,
        code: randomCode(),
        userId: user.id,
        userName: user.name,
        items,
        total,
        slotId: slot.id,
        slotName: slot.name,
        pickupDate: today,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentMethod === 'card_demo' ? 'paid' : 'unpaid',
        status: 'received',
        note: input.note.trim().slice(0, 200),
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      db.orders.push(order)
      save('orders')
      return clone(order)
    },
    async cancelMyOrder(id) {
      const user = requireUser()
      const o = db.orders.find((x) => x.id === id && x.userId === user.id)
      if (!o) throw new AppError('Sipariş bulunamadı.')
      if (o.status !== 'received') throw new AppError('Sipariş hazırlanmaya başladığı için artık iptal edilemez.')
      o.status = 'cancelled'
      o.updatedAt = new Date().toISOString()
      save('orders')
    },
    async getOrder(id) {
      const user = requireUser()
      const o = db.orders.find((x) => x.id === id)
      if (!o || (o.userId !== user.id && user.role !== 'admin')) return null
      return clone(o)
    },
    async listMyOrders() {
      const user = requireUser()
      return clone(db.orders.filter((o) => o.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
    },
    async listOrders(range) {
      requireAdmin()
      return clone(db.orders.filter((o) => inRange(o.createdAt, range)))
    },
    async setOrderStatus(id, status: OrderStatus) {
      requireAdmin()
      const o = db.orders.find((x) => x.id === id)
      if (!o) throw new AppError('Sipariş bulunamadı.')
      o.status = status
      if (status === 'delivered') o.paymentStatus = 'paid'
      o.updatedAt = new Date().toISOString()
      save('orders')
    },

    async logSearch(term, normalized, resultCount) {
      db.searchLogs.push({
        id: uid(),
        term: term.slice(0, 60),
        normalized,
        resultCount,
        userId: null, // aramalar kişiyle eşleştirilmeden saklanır
        createdAt: new Date().toISOString(),
      })
      save()
    },
    async requestProduct(term, normalized) {
      db.requests.push({
        id: uid(),
        term: term.slice(0, 60),
        normalized,
        userId: null,
        createdAt: new Date().toISOString(),
      })
      save()
    },
    async listSearchLogs(range) {
      requireAdmin()
      return clone(db.searchLogs.filter((x) => inRange(x.createdAt, range)))
    },
    async listProductRequests(range) {
      requireAdmin()
      return clone(db.requests.filter((x) => inRange(x.createdAt, range)))
    },

    subscribe(topic, cb) {
      if (!listeners.has(topic)) listeners.set(topic, new Set())
      listeners.get(topic)!.add(cb)
      return () => listeners.get(topic)!.delete(cb)
    },

    async resetDemo(withHistory) {
      const session = sessionStorage.getItem(SESSION_KEY)
      db = freshDB(withHistory)
      save('orders', 'menu', 'settings')
      if (session && !db.users.some((u) => u.id === session)) setSession(null)
    },
  }
}
