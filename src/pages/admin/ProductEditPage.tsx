import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button, Card, ErrorBox, Field, Icon, Loading, ProductThumb, Toggle, inputClass } from '../../components/ui'
import { useMenu } from '../../hooks/data'
import { backend, errorMessage } from '../../lib/backend'
import { uid } from '../../lib/format'
import type { OptionGroup, Product } from '../../lib/types'
import { useToast } from '../../state/toast'

type Draft = Omit<Product, 'id' | 'price'> & { id?: string; price: string }

const empty = (sort: number, categoryId: string | null): Draft => ({
  name: '',
  description: '',
  categoryId,
  price: '',
  emoji: '🍽️',
  imageUrl: null,
  available: true,
  active: true,
  options: [],
  sort,
})

/** Fotoğrafı en fazla 600 px'e küçültüp JPEG'e çevirir (hızlı yüklensin, az yer kaplasın) */
async function resizeImage(file: File, max = 600): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('Fotoğraf açılamadı.'))
      i.src = url
    })
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Fotoğraf işlenemedi.'))), 'image/jpeg', 0.8))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function ProductEditPage() {
  const { id = 'yeni' } = useParams()
  const isNew = id === 'yeni'
  const navigate = useNavigate()
  const toast = useToast()
  const menu = useMenu()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!menu.data || draft) return
    if (isNew) {
      setDraft(empty(menu.data.products.length + 1, menu.data.categories[0]?.id ?? null))
    } else {
      const p = menu.data.products.find((x) => x.id === id)
      if (p) setDraft({ ...structuredClone(p), price: String(p.price).replace('.', ',') })
    }
  }, [menu.data, id, isNew, draft])

  if (menu.loading && !menu.data) return <Loading />
  if (!draft) {
    const exists = isNew || menu.data?.products.some((x) => x.id === id)
    return exists ? <Loading /> : <ErrorBox text="Ürün bulunamadı." />
  }

  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch })
  const setGroup = (gi: number, patch: Partial<OptionGroup>) => set({ options: draft.options.map((g, i) => (i === gi ? { ...g, ...patch } : g)) })

  const pickImage = async (file: File | undefined) => {
    if (!file) return
    setUploading(true)
    try {
      const blob = await resizeImage(file)
      set({ imageUrl: await backend.uploadImage(blob) })
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const save = async () => {
    setError(null)
    const price = Number(draft.price.replace(',', '.'))
    if (!draft.name.trim()) return setError('Ürün adını yaz.')
    if (!Number.isFinite(price) || price < 0 || draft.price.trim() === '') return setError('Geçerli bir fiyat yaz.')
    for (const g of draft.options) {
      if (!g.name.trim()) return setError('Her seçenek grubunun bir adı olmalı (ör. "Şeker").')
      if (!g.choices.length) return setError(`"${g.name}" grubuna en az bir seçenek ekle.`)
      if (g.choices.some((c) => !c.name.trim())) return setError(`"${g.name}" grubundaki seçeneklerin adı boş olamaz.`)
    }
    setBusy(true)
    try {
      await backend.saveProduct({
        ...draft,
        name: draft.name.trim(),
        description: draft.description.trim(),
        price: Math.round(price * 100) / 100,
      })
      toast(isNew ? 'Ürün eklendi' : 'Ürün kaydedildi', 'success')
      navigate('/kantin/menu')
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!draft.id || !confirm(`"${draft.name}" kalıcı olarak silinsin mi? (Sadece gizlemek için "Menüde göster"i kapatabilirsin.)`)) return
    try {
      await backend.deleteProduct(draft.id)
      toast('Ürün silindi', 'info')
      navigate('/kantin/menu')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <div className="mx-auto max-w-2xl pb-10">
      <Link to="/kantin/menu" className="-ml-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-stone-600">
        {Icon.back()} Menü
      </Link>
      <h1 className="mt-2 text-2xl font-extrabold">{isNew ? 'Yeni ürün' : 'Ürünü düzenle'}</h1>

      <Card className="mt-4 space-y-4">
        <div className="flex items-center gap-4">
          <ProductThumb product={{ ...draft, name: draft.name }} className="h-24 w-24 text-5xl" />
          <div className="space-y-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
            <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading}>
              📷 {draft.imageUrl ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}
            </Button>
            {draft.imageUrl && (
              <button className="block text-sm text-rose-600" onClick={() => set({ imageUrl: null })}>
                Fotoğrafı kaldır
              </button>
            )}
            {!draft.imageUrl && <p className="text-xs text-stone-500">Fotoğraf yoksa simge gösterilir.</p>}
          </div>
        </div>

        <div className="grid grid-cols-[5rem_1fr] gap-3">
          <Field label="Simge">
            <input className={`${inputClass} text-center text-xl`} value={draft.emoji} onChange={(e) => set({ emoji: e.target.value.slice(0, 4) })} />
          </Field>
          <Field label="Ürün adı">
            <input className={inputClass} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Örn: Kaşarlı Tost" />
          </Field>
        </div>
        <Field label="Açıklama" hint="İsteğe bağlı, menüde ürün adının altında görünür">
          <input className={inputClass} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fiyat (₺)">
            <input className={inputClass} inputMode="decimal" value={draft.price} onChange={(e) => set({ price: e.target.value.replace(/[^\d.,]/g, '') })} placeholder="0" />
          </Field>
          <Field label="Kategori">
            <select className={inputClass} value={draft.categoryId ?? ''} onChange={(e) => set({ categoryId: e.target.value || null })}>
              <option value="">Kategorisiz</option>
              {menu.data!.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3.5 py-3">
          <div>
            <p className="font-semibold">Satışta</p>
            <p className="text-xs text-stone-500">Kapatırsan menüde “Tükendi” yazar, sipariş verilemez</p>
          </div>
          <Toggle checked={draft.available} onChange={(v) => set({ available: v })} label="Satışta" />
        </div>
        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3.5 py-3">
          <div>
            <p className="font-semibold">Menüde göster</p>
            <p className="text-xs text-stone-500">Kapatırsan öğrenciler bu ürünü hiç görmez</p>
          </div>
          <Toggle checked={draft.active} onChange={(v) => set({ active: v })} label="Menüde göster" />
        </div>
      </Card>

      <Card className="mt-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold">Seçenekler</h2>
            <p className="text-xs text-stone-500">Örn: Şeker (sade/orta/şekerli), Ekstra (domates +5 ₺)</p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => set({ options: [...draft.options, { id: uid(), name: '', required: false, multiple: false, choices: [{ id: uid(), name: '', priceDelta: 0 }] }] })}
          >
            + Grup ekle
          </Button>
        </div>
        {draft.options.length === 0 && <p className="mt-3 text-sm text-stone-500">Bu ürünün seçeneği yok.</p>}
        <div className="mt-3 space-y-4">
          {draft.options.map((g, gi) => (
            <div key={g.id} className="rounded-xl p-3 ring-1 ring-stone-200">
              <div className="flex gap-2">
                <input className={inputClass} value={g.name} onChange={(e) => setGroup(gi, { name: e.target.value })} placeholder="Grup adı (ör. Şeker)" />
                <button className="rounded-lg px-2 text-rose-600 hover:bg-rose-50" onClick={() => set({ options: draft.options.filter((_, i) => i !== gi) })} aria-label="Grubu sil">
                  {Icon.trash()}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={g.required} onChange={(e) => setGroup(gi, { required: e.target.checked })} />
                  Seçim zorunlu
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={g.multiple} onChange={(e) => setGroup(gi, { multiple: e.target.checked })} />
                  Birden fazla seçilebilir
                </label>
              </div>
              <div className="mt-3 space-y-2">
                {g.choices.map((c, ci) => (
                  <div key={c.id} className="flex items-center gap-2">
                    <input
                      className={inputClass}
                      value={c.name}
                      onChange={(e) => setGroup(gi, { choices: g.choices.map((x, i) => (i === ci ? { ...x, name: e.target.value } : x)) })}
                      placeholder="Seçenek"
                    />
                    <div className="relative w-28 shrink-0">
                      <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-stone-500">+₺</span>
                      <input
                        className={`${inputClass} pl-9`}
                        inputMode="decimal"
                        value={c.priceDelta || ''}
                        placeholder="0"
                        onChange={(e) => {
                          const v = Number(e.target.value.replace(',', '.'))
                          setGroup(gi, { choices: g.choices.map((x, i) => (i === ci ? { ...x, priceDelta: Number.isFinite(v) ? v : 0 } : x)) })
                        }}
                      />
                    </div>
                    <button
                      className="rounded-lg p-2 text-stone-400 hover:bg-stone-100 disabled:opacity-30"
                      disabled={g.choices.length === 1}
                      onClick={() => setGroup(gi, { choices: g.choices.filter((_, i) => i !== ci) })}
                      aria-label="Seçeneği sil"
                    >
                      {Icon.trash('h-4 w-4')}
                    </button>
                  </div>
                ))}
                <button className="text-sm font-semibold text-brand-700" onClick={() => setGroup(gi, { choices: [...g.choices, { id: uid(), name: '', priceDelta: 0 }] })}>
                  + Seçenek ekle
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {error && <div className="mt-4"><ErrorBox text={error} /></div>}

      <div className="mt-5 flex gap-2">
        {!isNew && (
          <Button variant="ghost" className="text-rose-600" onClick={remove}>
            Sil
          </Button>
        )}
        <Button size="lg" className="flex-1" onClick={save} loading={busy}>
          Kaydet
        </Button>
      </div>
    </div>
  )
}
