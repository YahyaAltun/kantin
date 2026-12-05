import { useEffect, useMemo, useState } from 'react'
import { formatTL, round2 } from '../lib/format'
import type { Product } from '../lib/types'
import { Button, Icon, ProductThumb, Sheet } from './ui'

export function ProductSheet({
  product,
  onClose,
  onAdd,
  canOrder,
}: {
  product: Product | null
  onClose: () => void
  onAdd: (p: Product, choices: Record<string, string[]>, qty: number) => void
  canOrder: boolean
}) {
  const [choices, setChoices] = useState<Record<string, string[]>>({})
  const [qty, setQty] = useState(1)

  useEffect(() => {
    if (!product) return
    // Zorunlu tekli seçimlerde ilk seçenek hazır seçili gelsin
    const init: Record<string, string[]> = {}
    for (const g of product.options) if (g.required && !g.multiple && g.choices[0]) init[g.id] = [g.choices[0].id]
    setChoices(init)
    setQty(1)
  }, [product])

  const unit = useMemo(() => {
    if (!product) return 0
    let extra = 0
    for (const g of product.options) for (const cid of choices[g.id] ?? []) extra += g.choices.find((c) => c.id === cid)?.priceDelta ?? 0
    return round2(product.price + extra)
  }, [product, choices])

  if (!product) return null
  const missing = product.options.filter((g) => g.required && !(choices[g.id]?.length))

  const toggle = (gid: string, cid: string, multiple: boolean) => {
    setChoices((c) => {
      const cur = c[gid] ?? []
      if (!multiple) return { ...c, [gid]: [cid] }
      return { ...c, [gid]: cur.includes(cid) ? cur.filter((x) => x !== cid) : [...cur, cid] }
    })
  }

  return (
    <Sheet open={!!product} onClose={onClose} title={product.name}>
      <div className="flex gap-4">
        <ProductThumb product={product} className="h-24 w-24 text-5xl" />
        <div className="min-w-0 flex-1">
          {product.description && <p className="text-sm text-stone-600">{product.description}</p>}
          <p className="mt-2 text-lg font-bold">{formatTL(product.price)}</p>
          {!product.available && <p className="mt-1 text-sm font-semibold text-rose-600">Şu an tükendi</p>}
        </div>
      </div>

      {product.options.map((g) => (
        <fieldset key={g.id} className="mt-5">
          <legend className="mb-2 flex items-center gap-2 text-sm font-semibold">
            {g.name}
            <span className="text-xs font-normal text-stone-500">
              {g.required ? (g.multiple ? 'en az bir seçim' : 'zorunlu') : g.multiple ? 'isteğe bağlı, birden fazla' : 'isteğe bağlı'}
            </span>
          </legend>
          <div className="space-y-2">
            {g.choices.map((c) => {
              const on = (choices[g.id] ?? []).includes(c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggle(g.id, c.id, g.multiple)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left text-[15px] ring-1 transition ${
                    on ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-white ring-stone-200'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`flex h-5 w-5 items-center justify-center ${g.multiple ? 'rounded-md' : 'rounded-full'} ${
                        on ? 'bg-brand-600 text-white' : 'ring-2 ring-stone-300'
                      }`}
                    >
                      {on && Icon.check('h-3.5 w-3.5')}
                    </span>
                    {c.name}
                  </span>
                  {c.priceDelta !== 0 && <span className="text-sm text-stone-600">+{formatTL(c.priceDelta)}</span>}
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}

      <div className="mt-6 flex items-center gap-3">
        <div className="flex items-center rounded-xl ring-1 ring-stone-300">
          <button className="p-3 text-stone-700 disabled:text-stone-300" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Azalt">
            {Icon.minus()}
          </button>
          <span className="w-8 text-center text-lg font-bold">{qty}</span>
          <button className="p-3 text-stone-700 disabled:text-stone-300" onClick={() => setQty((q) => Math.min(20, q + 1))} disabled={qty >= 20} aria-label="Artır">
            {Icon.plus()}
          </button>
        </div>
        <Button
          className="flex-1"
          size="lg"
          disabled={!product.available || missing.length > 0 || !canOrder}
          onClick={() => onAdd(product, choices, qty)}
        >
          {product.available ? `Sepete ekle · ${formatTL(unit * qty)}` : 'Tükendi'}
        </Button>
      </div>
      {missing.length > 0 && <p className="mt-2 text-center text-xs text-stone-500">{missing.map((g) => g.name).join(', ')} seçmelisin</p>}
    </Sheet>
  )
}
