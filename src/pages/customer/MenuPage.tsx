import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ProductSheet } from '../../components/ProductSheet'
import { Button, ErrorBox, Icon, Loading, ProductThumb } from '../../components/ui'
import { useMenu, useSettings } from '../../hooks/data'
import { backend } from '../../lib/backend'
import { formatTL } from '../../lib/format'
import { matchProducts, normalize } from '../../lib/search'
import type { Product } from '../../lib/types'
import { useAuth } from '../../state/auth'
import { resolveLines, useCart } from '../../state/cart'
import { useToast } from '../../state/toast'

const LOG_DELAY = 1500

export function MenuPage() {
  const { user } = useAuth()
  const menu = useMenu()
  const settings = useSettings()
  const cart = useCart()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<string>('all')
  const [selected, setSelected] = useState<Product | null>(null)
  const [requested, setRequested] = useState<Set<string>>(new Set())
  const lastLogged = useRef('')

  const products = useMemo(() => (menu.data?.products ?? []).filter((p) => p.active), [menu.data])
  const categories = menu.data?.categories ?? []
  const searching = normalize(query).length > 0
  const results = useMemo(() => (searching ? matchProducts(query, products, categories) : []), [searching, query, products, categories])

  // Arama raporu: kullanıcı yazmayı bırakınca (harf harf değil) kaydedilir
  const logNow = (term: string) => {
    const n = normalize(term)
    if (n.length < 2 || n === lastLogged.current) return
    lastLogged.current = n
    void backend.logSearch(term.trim(), n, matchProducts(term, products, categories).length).catch(() => {})
  }
  useEffect(() => {
    if (!searching) return
    const t = setTimeout(() => logNow(query), LOG_DELAY)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const cartTotal = useMemo(
    () => resolveLines(cart.lines, products).reduce((s, l) => s + l.lineTotal, 0),
    [cart.lines, products],
  )

  const accepting = settings.data?.acceptingOrders ?? true

  const quickAdd = (p: Product) => {
    if (p.options.length) return setSelected(p)
    cart.add(p.id, {})
    toast(`${p.name} sepete eklendi`, 'success')
  }

  const addFromSheet = (p: Product, choices: Record<string, string[]>, qty: number) => {
    cart.add(p.id, choices, qty)
    setSelected(null)
    toast(`${qty > 1 ? qty + ' × ' : ''}${p.name} sepete eklendi`, 'success')
  }

  const requestMissing = async () => {
    const n = normalize(query)
    try {
      await backend.requestProduct(query.trim(), n)
      setRequested((s) => new Set(s).add(n))
      toast('Teşekkürler! İsteğini kantine ilettik.', 'success')
    } catch {
      toast('İstek gönderilemedi, tekrar dene.', 'error')
    }
  }

  const visible = cat === 'all' ? products : products.filter((p) => p.categoryId === cat)
  const grouped = [
    ...categories.map((c) => ({ cat: c, items: visible.filter((p) => p.categoryId === c.id) })),
    { cat: { id: 'none', name: 'Diğer', emoji: '🍽️', sort: 999 }, items: visible.filter((p) => !categories.some((c) => c.id === p.categoryId)) },
  ].filter((g) => g.items.length)

  return (
    <div>
      <header className="px-4 pt-5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-stone-500">{user ? `Merhaba ${user.name.split(' ')[0]} 👋` : 'Hoş geldin 👋'}</p>
            <h1 className="text-2xl font-extrabold tracking-tight">{settings.data?.canteenName ?? 'Kantin'}</h1>
          </div>
          {!user && (
            <Link to="/giris" className="mt-1 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand-700 ring-1 ring-brand-200">
              Giriş yap
            </Link>
          )}
          {user?.role === 'admin' && (
            <Link to="/kantin" className="mt-1 rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white">
              Kantin paneli
            </Link>
          )}
        </div>
        {!accepting && (
          <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
            ⏸️ {settings.data?.closedMessage || 'Kantin şu an sipariş almıyor.'}
          </div>
        )}
      </header>

      <div className="sticky top-0 z-30 bg-cream/95 px-4 pt-1 pb-2 backdrop-blur">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            logNow(query)
            ;(document.activeElement as HTMLElement | null)?.blur()
          }}
          className="relative"
        >
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-400">{Icon.search()}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onBlur={() => logNow(query)}
            placeholder="Menüde ara: tost, çay, kahve…"
            className="h-12 w-full rounded-2xl border-0 bg-white pr-4 pl-11 text-[16px] shadow-sm ring-1 ring-stone-200 placeholder:text-stone-400 focus:ring-2 focus:ring-brand-500 focus:outline-none"
            enterKeyHint="search"
            aria-label="Menüde ara"
          />
        </form>
        {!searching && categories.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
            {[{ id: 'all', name: 'Tümü', emoji: '✨' }, ...categories].map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap ring-1 transition ${
                  cat === c.id ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-700 ring-stone-200'
                }`}
              >
                <span className="mr-1">{c.emoji}</span>
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 pb-6">
        {menu.loading && !menu.data ? (
          <Loading text="Menü yükleniyor…" />
        ) : menu.error ? (
          <ErrorBox text={menu.error} onRetry={menu.reload} />
        ) : searching ? (
          results.length ? (
            <div className="mt-2 space-y-2.5">
              <p className="text-sm text-stone-500">{results.length} sonuç</p>
              {results.map((p) => (
                <ProductRow key={p.id} p={p} onOpen={() => setSelected(p)} onAdd={() => quickAdd(p)} accepting={accepting} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center px-4 py-12 text-center">
              <div className="mb-3 text-5xl">🔍</div>
              <h3 className="text-lg font-semibold">“{query.trim()}” menüde yok</h3>
              <p className="mt-1 max-w-xs text-sm text-stone-500">Görmek istediğin bir ürün varsa kantine iletebiliriz.</p>
              {requested.has(normalize(query)) ? (
                <p className="mt-5 text-sm font-semibold text-emerald-700">✓ İsteğin iletildi</p>
              ) : (
                <Button className="mt-5" variant="secondary" onClick={requestMissing}>
                  🙋 Bunu menüde görmek isterim
                </Button>
              )}
            </div>
          )
        ) : (
          grouped.map((g) => (
            <section key={g.cat.id} className="mt-4">
              <h2 className="mb-2 text-lg font-bold">
                <span className="mr-1.5">{g.cat.emoji}</span>
                {g.cat.name}
              </h2>
              <div className="space-y-2.5">
                {g.items.map((p) => (
                  <ProductRow key={p.id} p={p} onOpen={() => setSelected(p)} onAdd={() => quickAdd(p)} accepting={accepting} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>

      {cart.count > 0 && (
        <div className="fixed inset-x-0 bottom-[68px] z-30 px-4 pb-2">
          <Link
            to="/sepet"
            className="mx-auto flex max-w-2xl items-center justify-between rounded-2xl bg-brand-600 px-5 py-3.5 text-white shadow-lg shadow-brand-600/30"
          >
            <span className="flex items-center gap-2 font-semibold">
              <span className="rounded-lg bg-white/20 px-2 py-0.5 text-sm">{cart.count}</span>
              Sepeti gör
            </span>
            <span className="font-bold">{formatTL(cartTotal)}</span>
          </Link>
        </div>
      )}

      <ProductSheet product={selected} onClose={() => setSelected(null)} onAdd={addFromSheet} canOrder={accepting} />
    </div>
  )
}

function ProductRow({ p, onOpen, onAdd, accepting }: { p: Product; onOpen: () => void; onAdd: () => void; accepting: boolean }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-stone-200/70 ${p.available ? '' : 'opacity-60'}`}
    >
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <ProductThumb product={p} className={`h-16 w-16 shrink-0 text-3xl ${p.available ? '' : 'grayscale'}`} />
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{p.name}</h3>
          {p.description && <p className="line-clamp-1 text-sm text-stone-500">{p.description}</p>}
          <p className="mt-0.5 font-bold text-stone-900">
            {formatTL(p.price)}
            {!p.available && <span className="ml-2 rounded-md bg-rose-100 px-1.5 py-0.5 text-xs font-semibold text-rose-700">Tükendi</span>}
          </p>
        </div>
      </button>
      <button
        onClick={onAdd}
        disabled={!p.available || !accepting}
        aria-label={`${p.name} sepete ekle`}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-sm active:scale-95 disabled:bg-stone-300"
      >
        {Icon.plus()}
      </button>
    </div>
  )
}
