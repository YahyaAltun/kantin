import { createClient, type PostgrestError, type RealtimeChannel, type Session } from '@supabase/supabase-js'
import type { Category, Order, Product, ProductRequest, SearchLog, Settings, Slot, Topic, User } from '../types'
import { AppError, type Backend } from './types'

/**
 * CANLI veritabanı: Supabase. Kurulum için README.md → "Canlıya alma (Supabase)".
 * Güvenlik kuralları ve sipariş kontrolleri veritabanında (supabase/schema.sql).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>

function translate(message: string): string {
  const m = message || ''
  if (/invalid login credentials/i.test(m)) return 'E-posta veya şifre hatalı.'
  if (/email not confirmed/i.test(m)) return 'E-posta adresini henüz doğrulamadın. Gelen kutundaki bağlantıya tıkla.'
  if (/already registered|already been registered/i.test(m)) return 'Bu e-posta ile zaten bir hesap var.'
  if (/password should be at least/i.test(m)) return 'Şifre en az 6 karakter olmalı.'
  if (/rate limit|too many requests/i.test(m)) return 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.'
  if (/invalid email|unable to validate email/i.test(m)) return 'Geçerli bir e-posta adresi yaz.'
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Bağlantı kurulamadı. İnternetini kontrol et.'
  if (/row-level security|permission denied/i.test(m)) return 'Bu işlem için yetkin yok.'
  if (/jwt expired/i.test(m)) return 'Oturumun sona erdi. Lütfen tekrar giriş yap.'
  return m
}

const fail = (e: { message: string } | PostgrestError | null | undefined): never => {
  throw new AppError(translate(e?.message ?? 'Bir şeyler ters gitti.'))
}

const num = (v: unknown) => Number(v ?? 0)

const toSettings = (r: Row): Settings => ({
  canteenName: r.canteen_name,
  acceptingOrders: r.accepting_orders,
  closedMessage: r.closed_message,
  slots: ((r.slots ?? []) as Slot[]).map((s) => ({ ...s, capacity: num(s.capacity), sort: num(s.sort), time: s.time || null })),
})

const toCategory = (r: Row): Category => ({ id: r.id, name: r.name, emoji: r.emoji, sort: r.sort })

const toProduct = (r: Row): Product => ({
  id: r.id,
  categoryId: r.category_id,
  name: r.name,
  description: r.description ?? '',
  price: num(r.price),
  imageUrl: r.image_url,
  emoji: r.emoji,
  available: r.available,
  active: r.active,
  options: (r.options ?? []).map((g: Row) => ({
    ...g,
    choices: (g.choices ?? []).map((c: Row) => ({ ...c, priceDelta: num(c.priceDelta) })),
  })),
  sort: r.sort,
})

const fromProduct = (p: Omit<Product, 'id'>) => ({
  category_id: p.categoryId,
  name: p.name,
  description: p.description,
  price: p.price,
  image_url: p.imageUrl,
  emoji: p.emoji,
  available: p.available,
  active: p.active,
  options: p.options,
  sort: p.sort,
})

const toOrder = (r: Row): Order => ({
  id: r.id,
  number: r.number,
  code: r.code,
  userId: r.user_id,
  userName: r.user_name,
  items: ((r.items ?? []) as Row[]).map((i) => ({
    productId: i.productId,
    name: i.name,
    qty: num(i.qty),
    unitPrice: num(i.unitPrice),
    lineTotal: num(i.lineTotal),
    options: ((i.options ?? []) as Row[]).map((o) => ({ ...o, priceDelta: num(o.priceDelta) })) as Order['items'][number]['options'],
  })),
  total: num(r.total),
  slotId: r.slot_id,
  slotName: r.slot_name,
  pickupDate: r.pickup_date,
  paymentMethod: r.payment_method,
  paymentStatus: r.payment_status,
  status: r.status,
  note: r.note ?? '',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

const TOPIC_TABLES: Record<Topic, string[]> = {
  orders: ['orders'],
  menu: ['products', 'categories'],
  settings: ['settings'],
}

export function createSupabaseBackend(url: string, key: string): Backend {
  const sb = createClient(url, key, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  const baseUrl = () => window.location.origin + window.location.pathname
  let profile: User | null = null

  async function userFrom(session: Session | null): Promise<User | null> {
    if (!session?.user) {
      profile = null
      return null
    }
    if (profile?.id === session.user.id) return profile
    const { data, error } = await sb.from('profiles').select('name, role').eq('id', session.user.id).maybeSingle()
    if (error) fail(error)
    profile = {
      id: session.user.id,
      email: session.user.email ?? '',
      name: data?.name || session.user.email || '',
      role: data?.role === 'admin' ? 'admin' : 'customer',
    }
    return profile
  }

  async function currentUser(): Promise<User | null> {
    const { data } = await sb.auth.getSession()
    return userFrom(data.session)
  }

  async function requireUser(): Promise<User> {
    const u = await currentUser()
    if (!u) throw new AppError('Devam etmek için giriş yapmalısın.')
    return u
  }

  /** 1000 satır sınırını aşan listeleri parça parça çeker */
  async function fetchAll(build: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: PostgrestError | null }>) {
    const out: Row[] = []
    const size = 1000
    for (let from = 0; ; from += size) {
      const { data, error } = await build(from, from + size - 1)
      if (error) fail(error)
      out.push(...(data ?? []))
      if (!data || data.length < size) break
    }
    return out
  }

  // ---------- canlı güncelleme ----------
  const channels = new Map<Topic, { ch: RealtimeChannel; cbs: Set<() => void>; fire: () => void }>()
  document.addEventListener('visibilitychange', () => {
    // Telefon arka plandan dönünce kaçırılan değişiklikleri yakala
    if (document.visibilityState === 'visible') channels.forEach((c) => c.fire())
  })

  return {
    mode: 'supabase',

    // ---------- giriş ----------
    getCurrentUser: currentUser,
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        // Supabase önerisi: bu geri çağırmanın içinde başka Supabase çağrısını bekleme
        setTimeout(async () => {
          if (event === 'PASSWORD_RECOVERY') {
            window.location.replace(baseUrl() + '#/yeni-sifre')
          } else if (event === 'SIGNED_IN' && window.location.search.includes('code=')) {
            window.history.replaceState(null, '', baseUrl() + window.location.hash)
          }
          if (event === 'SIGNED_OUT') profile = null
          try {
            cb(await userFrom(session))
          } catch {
            cb(null)
          }
        }, 0)
      })
      return () => data.subscription.unsubscribe()
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
      if (error) fail(error)
      return (await userFrom(data.session))!
    },
    async signUp(name, email, password) {
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { name: name.trim() }, emailRedirectTo: baseUrl() },
      })
      if (error) fail(error)
      if (!data.session) {
        // E-posta doğrulaması açıksa oturum hemen açılmaz
        throw new AppError('CONFIRM:Hesabını doğrulamak için e-postana bir bağlantı gönderdik. Bağlantıya tıkladıktan sonra giriş yapabilirsin.')
      }
      return (await userFrom(data.session))!
    },
    async signOut() {
      profile = null
      const { error } = await sb.auth.signOut()
      if (error) fail(error)
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: baseUrl() })
      if (error) fail(error)
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password })
      if (error) fail(error)
    },

    // ---------- ayarlar ----------
    async getSettings() {
      const { data, error } = await sb.from('settings').select('*').eq('id', 1).single()
      if (error) fail(error)
      return toSettings(data!)
    },
    async saveSettings(s) {
      const { error } = await sb
        .from('settings')
        .update({ canteen_name: s.canteenName, accepting_orders: s.acceptingOrders, closed_message: s.closedMessage, slots: s.slots })
        .eq('id', 1)
      if (error) fail(error)
    },

    // ---------- menü ----------
    async listCategories() {
      const { data, error } = await sb.from('categories').select('*').order('sort')
      if (error) fail(error)
      return (data ?? []).map(toCategory)
    },
    async saveCategory(c) {
      const row = { name: c.name, emoji: c.emoji, sort: c.sort }
      const q = c.id ? sb.from('categories').update(row).eq('id', c.id) : sb.from('categories').insert(row)
      const { data, error } = await q.select().single()
      if (error) fail(error)
      return toCategory(data!)
    },
    async deleteCategory(id) {
      const { error } = await sb.from('categories').delete().eq('id', id)
      if (error) fail(error)
    },
    async listProducts() {
      const { data, error } = await sb.from('products').select('*').order('sort')
      if (error) fail(error)
      return (data ?? []).map(toProduct)
    },
    async saveProduct(p) {
      const row = fromProduct(p)
      const q = p.id ? sb.from('products').update(row).eq('id', p.id) : sb.from('products').insert(row)
      const { data, error } = await q.select().single()
      if (error) fail(error)
      return toProduct(data!)
    },
    async deleteProduct(id) {
      const { error } = await sb.from('products').delete().eq('id', id)
      if (error) fail(error)
    },
    async uploadImage(file) {
      const path = `${crypto.randomUUID()}.jpg`
      const { error } = await sb.storage.from('product-images').upload(path, file, { contentType: 'image/jpeg', upsert: false })
      if (error) fail(error)
      return sb.storage.from('product-images').getPublicUrl(path).data.publicUrl
    },

    // ---------- siparişler ----------
    async getSlotUsage(date) {
      const { data, error } = await sb.rpc('slot_usage', { p_date: date })
      if (error) fail(error)
      const out: Record<string, number> = {}
      for (const r of (data ?? []) as Row[]) out[r.slot_id] = num(r.n)
      return out
    },
    async placeOrder(input) {
      await requireUser()
      const { data, error } = await sb.rpc('place_order', {
        p_items: input.items,
        p_slot_id: input.slotId,
        p_payment_method: input.paymentMethod,
        p_note: input.note,
      })
      if (error) fail(error)
      return toOrder(data as Row)
    },
    async cancelMyOrder(id) {
      const { error } = await sb.rpc('cancel_my_order', { p_id: id })
      if (error) fail(error)
    },
    async getOrder(id) {
      await requireUser()
      const { data, error } = await sb.from('orders').select('*').eq('id', id).maybeSingle()
      if (error) fail(error)
      return data ? toOrder(data) : null
    },
    async listMyOrders() {
      const u = await requireUser()
      const { data, error } = await sb.from('orders').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(100)
      if (error) fail(error)
      return (data ?? []).map(toOrder)
    },
    async listOrders(range) {
      const rows = await fetchAll((from, to) =>
        sb.from('orders').select('*').gte('created_at', range.from).lte('created_at', range.to).order('created_at').range(from, to),
      )
      return rows.map(toOrder)
    },
    async setOrderStatus(id, status) {
      const patch: Row = { status }
      if (status === 'delivered') patch.payment_status = 'paid'
      const { error } = await sb.from('orders').update(patch).eq('id', id)
      if (error) fail(error)
    },

    // ---------- analiz ----------
    async logSearch(term, normalized, resultCount) {
      const { error } = await sb
        .from('search_logs')
        .insert({ term: term.slice(0, 60), normalized: normalized.slice(0, 60), result_count: resultCount })
      if (error) fail(error)
    },
    async requestProduct(term, normalized) {
      const { error } = await sb.from('product_requests').insert({ term: term.slice(0, 60), normalized: normalized.slice(0, 60) })
      if (error) fail(error)
    },
    async listSearchLogs(range) {
      const rows = await fetchAll((from, to) =>
        sb.from('search_logs').select('*').gte('created_at', range.from).lte('created_at', range.to).order('created_at').range(from, to),
      )
      return rows.map(
        (r): SearchLog => ({ id: String(r.id), term: r.term, normalized: r.normalized, resultCount: r.result_count, userId: null, createdAt: r.created_at }),
      )
    },
    async listProductRequests(range) {
      const rows = await fetchAll((from, to) =>
        sb.from('product_requests').select('*').gte('created_at', range.from).lte('created_at', range.to).order('created_at').range(from, to),
      )
      return rows.map((r): ProductRequest => ({ id: String(r.id), term: r.term, normalized: r.normalized, userId: null, createdAt: r.created_at }))
    },

    // ---------- canlı güncelleme ----------
    subscribe(topic, cb) {
      let entry = channels.get(topic)
      if (!entry) {
        const cbs = new Set<() => void>()
        let timer: ReturnType<typeof setTimeout> | undefined
        const fire = () => {
          clearTimeout(timer)
          timer = setTimeout(() => cbs.forEach((f) => f()), 150)
        }
        let ch = sb.channel(`kantin-${topic}-${Math.random().toString(36).slice(2, 8)}`)
        for (const table of TOPIC_TABLES[topic]) {
          ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, fire)
        }
        ch.subscribe((status) => {
          if (status === 'SUBSCRIBED') fire() // yeniden bağlanınca tazele
        })
        entry = { ch, cbs, fire }
        channels.set(topic, entry)
      }
      const e = entry
      e.cbs.add(cb)
      return () => {
        e.cbs.delete(cb)
        if (e.cbs.size === 0) {
          void sb.removeChannel(e.ch)
          channels.delete(topic)
        }
      }
    },
  }
}
