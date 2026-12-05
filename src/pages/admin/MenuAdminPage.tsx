import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, ErrorBox, Field, Icon, Loading, ProductThumb, Sheet, Toggle, inputClass } from '../../components/ui'
import { useMenu } from '../../hooks/data'
import { backend, errorMessage } from '../../lib/backend'
import { formatTL } from '../../lib/format'
import type { Category, Product } from '../../lib/types'
import { useToast } from '../../state/toast'

export function MenuAdminPage() {
  const menu = useMenu()
  const toast = useToast()
  const [editCat, setEditCat] = useState<Partial<Category> | null>(null)
  const [priceFor, setPriceFor] = useState<Product | null>(null)
  const [filter, setFilter] = useState('')

  if (menu.loading && !menu.data) return <Loading />
  if (menu.error) return <ErrorBox text={menu.error} onRetry={menu.reload} />
  const { categories, products } = menu.data!

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn()
      if (ok) toast(ok, 'success')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const moveCat = (c: Category, dir: -1 | 1) => {
    const sorted = [...categories]
    const i = sorted.findIndex((x) => x.id === c.id)
    const j = i + dir
    if (j < 0 || j >= sorted.length) return
    ;[sorted[i], sorted[j]] = [sorted[j], sorted[i]]
    void run(async () => {
      for (const [k, cat] of sorted.entries()) if (cat.sort !== k + 1) await backend.saveCategory({ ...cat, sort: k + 1 })
    })
  }

  const f = filter.trim().toLocaleLowerCase('tr-TR')
  const shown = products.filter((p) => !f || p.name.toLocaleLowerCase('tr-TR').includes(f))
  const groups = [
    ...categories.map((c) => ({ c, items: shown.filter((p) => p.categoryId === c.id) })),
    { c: null, items: shown.filter((p) => !categories.some((c) => c.id === p.categoryId)) },
  ]
  const soldOut = products.filter((p) => p.active && !p.available).length

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Menü</h1>
          <p className="text-sm text-stone-500">
            {products.filter((p) => p.active).length} ürün menüde{soldOut ? ` · ${soldOut} tükendi` : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditCat({ name: '', emoji: '🍽️', sort: categories.length + 1 })}>
            + Kategori
          </Button>
          <Link to="/kantin/menu/urun/yeni">
            <Button>+ Yeni ürün</Button>
          </Link>
        </div>
      </div>

      <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Ürün ara…" className={`${inputClass} mt-4`} />

      <div className="mt-4 space-y-6">
        {groups.map(({ c, items }) => {
          if (!c && !items.length) return null
          return (
            <section key={c?.id ?? 'none'}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold">
                  {c ? `${c.emoji} ${c.name}` : '🍽️ Kategorisiz'}{' '}
                  <span className="text-sm font-normal text-stone-400">({items.length})</span>
                </h2>
                {c && (
                  <div className="flex items-center gap-1 text-stone-500">
                    <button className="rounded-lg p-1.5 hover:bg-white" onClick={() => moveCat(c, -1)} aria-label="Yukarı taşı">▲</button>
                    <button className="rounded-lg p-1.5 hover:bg-white" onClick={() => moveCat(c, 1)} aria-label="Aşağı taşı">▼</button>
                    <button className="rounded-lg p-1.5 hover:bg-white" onClick={() => setEditCat(c)} aria-label="Kategoriyi düzenle">
                      {Icon.edit('h-4 w-4')}
                    </button>
                  </div>
                )}
              </div>
              {items.length === 0 ? (
                <p className="rounded-xl border-2 border-dashed border-stone-300 p-4 text-center text-sm text-stone-500">Bu kategoride ürün yok</p>
              ) : (
                <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
                  {items.map((p) => (
                    <div key={p.id} className={`flex items-center gap-3 border-b border-stone-100 px-3 py-2.5 last:border-0 ${p.active ? '' : 'bg-stone-50'}`}>
                      <ProductThumb product={p} className={`h-12 w-12 shrink-0 text-2xl ${p.active ? '' : 'opacity-40'}`} />
                      <Link to={`/kantin/menu/urun/${p.id}`} className="min-w-0 flex-1">
                        <p className={`truncate font-semibold ${p.active ? '' : 'text-stone-400 line-through'}`}>{p.name}</p>
                        <p className="text-xs text-stone-500">
                          {!p.active ? 'Menüde gizli' : p.available ? 'Satışta' : 'Tükendi'}
                          {p.options.length > 0 && ` · ${p.options.length} seçenek grubu`}
                        </p>
                      </Link>
                      <button
                        onClick={() => setPriceFor(p)}
                        className="rounded-lg bg-stone-100 px-2.5 py-1.5 text-sm font-bold hover:bg-stone-200"
                        aria-label={`${p.name} fiyatını değiştir`}
                      >
                        {formatTL(p.price)}
                      </button>
                      <div className="flex flex-col items-center gap-0.5">
                        <Toggle
                          checked={p.available}
                          label={`${p.name} satışta`}
                          onChange={(v) => run(() => backend.saveProduct({ ...p, available: v }), v ? `${p.name} tekrar satışta` : `${p.name} tükendi olarak işaretlendi`)}
                        />
                        <span className="text-[10px] text-stone-500">{p.available ? 'Var' : 'Tükendi'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>

      <CategorySheet
        cat={editCat}
        onClose={() => setEditCat(null)}
        onSave={(c) =>
          run(async () => {
            await backend.saveCategory(c as Category)
            setEditCat(null)
          }, 'Kategori kaydedildi')
        }
        onDelete={(c) => {
          const n = products.filter((p) => p.categoryId === c.id).length
          if (!confirm(`"${c.name}" silinsin mi?${n ? ` İçindeki ${n} ürün "Kategorisiz" olarak kalacak.` : ''}`)) return
          void run(async () => {
            await backend.deleteCategory(c.id!)
            setEditCat(null)
          }, 'Kategori silindi')
        }}
      />
      <PriceSheet
        product={priceFor}
        onClose={() => setPriceFor(null)}
        onSave={(p, price) =>
          run(async () => {
            await backend.saveProduct({ ...p, price })
            setPriceFor(null)
          }, `${p.name}: yeni fiyat ${formatTL(price)}`)
        }
      />
    </div>
  )
}

function CategorySheet({
  cat,
  onClose,
  onSave,
  onDelete,
}: {
  cat: Partial<Category> | null
  onClose: () => void
  onSave: (c: Partial<Category>) => void
  onDelete: (c: Partial<Category>) => void
}) {
  const [draft, setDraft] = useState<Partial<Category>>({})
  const [lastCat, setLastCat] = useState<Partial<Category> | null>(null)
  if (cat !== lastCat) {
    setLastCat(cat)
    setDraft(cat ?? {})
  }
  if (!cat) return null
  return (
    <Sheet open onClose={onClose} title={cat.id ? 'Kategoriyi düzenle' : 'Yeni kategori'}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.name?.trim()) return
          onSave({ ...draft, name: draft.name.trim() })
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-[5rem_1fr] gap-3">
          <Field label="Simge">
            <input className={`${inputClass} text-center text-xl`} value={draft.emoji ?? ''} onChange={(e) => setDraft({ ...draft, emoji: e.target.value.slice(0, 4) })} />
          </Field>
          <Field label="Kategori adı">
            <input className={inputClass} required value={draft.name ?? ''} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Örn: Tatlılar" />
          </Field>
        </div>
        <div className="flex gap-2">
          {cat.id && (
            <Button type="button" variant="ghost" className="text-rose-600" onClick={() => onDelete(cat)}>
              Sil
            </Button>
          )}
          <Button type="submit" className="flex-1">Kaydet</Button>
        </div>
      </form>
    </Sheet>
  )
}

function PriceSheet({ product, onClose, onSave }: { product: Product | null; onClose: () => void; onSave: (p: Product, price: number) => void }) {
  const [value, setValue] = useState('')
  const [last, setLast] = useState<Product | null>(null)
  if (product !== last) {
    setLast(product)
    setValue(product ? String(product.price).replace('.', ',') : '')
  }
  if (!product) return null
  const parsed = Number(value.replace(',', '.'))
  const valid = value.trim() !== '' && Number.isFinite(parsed) && parsed >= 0
  return (
    <Sheet open onClose={onClose} title="Fiyat değiştir">
      <Card className="mb-4 flex items-center gap-3 !p-3">
        <ProductThumb product={product} className="h-12 w-12 text-2xl" />
        <div>
          <p className="font-semibold">{product.name}</p>
          <p className="text-sm text-stone-500">Şu anki fiyat: {formatTL(product.price)}</p>
        </div>
      </Card>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onSave(product, Math.round(parsed * 100) / 100)
        }}
      >
        <Field label="Yeni fiyat (₺)">
          <input autoFocus inputMode="decimal" className={`${inputClass} !text-2xl font-bold`} value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, ''))} />
        </Field>
        <p className="mt-2 text-xs text-stone-500">Yeni fiyat hemen menüye yansır. Verilmiş siparişlerin tutarı değişmez.</p>
        <Button type="submit" size="lg" className="mt-4 w-full" disabled={!valid}>
          Kaydet
        </Button>
      </form>
    </Sheet>
  )
}
