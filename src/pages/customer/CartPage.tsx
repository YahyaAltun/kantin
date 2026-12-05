import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Card, EmptyState, ErrorBox, Icon, Loading, ProductThumb } from '../../components/ui'
import { useMenu, useSettings } from '../../hooks/data'
import { useLive } from '../../hooks/useLive'
import { backend, errorMessage } from '../../lib/backend'
import { formatTL, localDate, round2, slotTimePassed } from '../../lib/format'
import type { PaymentMethod } from '../../lib/types'
import { useAuth } from '../../state/auth'
import { resolveLines, useCart } from '../../state/cart'
import { useToast } from '../../state/toast'

export function toOrderInput(lines: ReturnType<typeof resolveLines>) {
  return lines.map((l) => ({
    productId: l.productId,
    qty: l.qty,
    options: Object.entries(l.choices).map(([groupId, choiceIds]) => ({ groupId, choiceIds })),
  }))
}

export function CartPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const cart = useCart()
  const menu = useMenu()
  const settings = useSettings()
  const usageFetcher = useCallback(() => backend.getSlotUsage(localDate()), [])
  const usage = useLive(usageFetcher, ['orders', 'settings'])

  const [slotId, setSlotId] = useState<string>(cart.checkout?.slotId ?? '')
  const [note, setNote] = useState(cart.checkout?.note ?? '')
  const [method, setMethod] = useState<PaymentMethod>(cart.checkout?.paymentMethod ?? 'card_demo')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const lines = useMemo(() => resolveLines(cart.lines, menu.data?.products ?? []), [cart.lines, menu.data])
  const total = round2(lines.reduce((s, l) => s + l.lineTotal, 0))
  const hasProblem = lines.some((l) => l.problem)

  const slots = useMemo(() => {
    const s = settings.data?.slots ?? []
    return [...s]
      .filter((x) => x.active)
      .sort((a, b) => a.sort - b.sort)
      .map((x) => {
        const used = usage.data?.[x.id] ?? 0
        const left = Math.max(0, x.capacity - used)
        const passed = slotTimePassed(x.time)
        return { ...x, left, disabled: passed || left === 0, reason: passed ? 'Süresi geçti' : left === 0 ? 'Doldu' : null }
      })
  }, [settings.data, usage.data])

  const chosen = slots.find((s) => s.id === slotId && !s.disabled)
  const accepting = settings.data?.acceptingOrders ?? true

  if (!cart.lines.length) {
    return (
      <div className="px-4 pt-6">
        <h1 className="text-2xl font-extrabold">Sepet</h1>
        <EmptyState
          icon="🧺"
          title="Sepetin boş"
          text="Menüden bir şeyler ekle, teneffüste sıra beklemeden al."
          action={
            <Link to="/">
              <Button>Menüye git</Button>
            </Link>
          }
        />
      </div>
    )
  }

  if (menu.loading && !menu.data) return <Loading />

  const submit = async () => {
    setError(null)
    if (!user) {
      navigate('/giris?next=/sepet')
      return
    }
    if (user.role === 'admin') {
      setError('Kantin hesabıyla sipariş verilemez. Öğrenci hesabıyla giriş yap.')
      return
    }
    if (!chosen) {
      setError('Lütfen teslim alacağın teneffüsü seç.')
      return
    }
    const checkout = { slotId: chosen.id, note, paymentMethod: method }
    if (method === 'card_demo') {
      cart.setCheckout(checkout)
      navigate('/odeme')
      return
    }
    setBusy(true)
    try {
      const order = await backend.placeOrder({ items: toOrderInput(lines), ...checkout })
      navigate(`/siparis/${order.id}?yeni=1`, { replace: true })
      cart.clear()
      cart.setCheckout(null)
    } catch (e) {
      setError(errorMessage(e))
      toast(errorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="px-4 pt-6 pb-36">
      <h1 className="text-2xl font-extrabold">Sepet</h1>

      <div className="mt-4 space-y-2.5">
        {lines.map((l) => (
          <Card key={l.key} className="!p-3">
            <div className="flex gap-3">
              {l.product && <ProductThumb product={l.product} className="h-14 w-14 shrink-0 text-2xl" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{l.product?.name ?? 'Ürün'}</h3>
                  <span className="font-bold whitespace-nowrap">{formatTL(l.lineTotal)}</span>
                </div>
                {l.options.length > 0 && <p className="text-sm text-stone-500">{l.options.map((o) => o.choiceName).join(', ')}</p>}
                {l.problem && <p className="mt-0.5 text-sm font-semibold text-rose-600">⚠️ {l.problem}</p>}
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center rounded-lg ring-1 ring-stone-300">
                    <button className="p-1.5" onClick={() => cart.setQty(l.key, l.qty - 1)} aria-label="Azalt">
                      {l.qty === 1 ? Icon.trash('h-4 w-4 text-rose-600') : Icon.minus('h-4 w-4')}
                    </button>
                    <span className="w-7 text-center font-semibold">{l.qty}</span>
                    <button className="p-1.5 disabled:text-stone-300" onClick={() => cart.setQty(l.key, l.qty + 1)} disabled={l.qty >= 20} aria-label="Artır">
                      {Icon.plus('h-4 w-4')}
                    </button>
                  </div>
                  {l.problem && (
                    <button className="text-sm font-semibold text-rose-600" onClick={() => cart.remove(l.key)}>
                      Kaldır
                    </button>
                  )}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <section className="mt-6">
        <h2 className="mb-2 font-bold">Ne zaman teslim alacaksın?</h2>
        {usage.error && <ErrorBox text={usage.error} onRetry={usage.reload} />}
        {slots.length === 0 ? (
          <p className="text-sm text-stone-500">Şu an seçilebilecek teslim zamanı yok.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {slots.map((s) => (
              <button
                key={s.id}
                disabled={s.disabled}
                onClick={() => setSlotId(s.id)}
                className={`rounded-2xl p-3 text-left ring-1 transition disabled:opacity-50 ${
                  slotId === s.id && !s.disabled ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-white ring-stone-200'
                }`}
              >
                <span className="block font-semibold">{s.name}</span>
                <span className="block text-xs text-stone-500">
                  {s.time ? `${s.time} · ` : ''}
                  {s.reason ?? `${s.left} yer kaldı`}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6">
        <h2 className="mb-2 font-bold">Ödeme</h2>
        <div className="space-y-2.5">
          {(
            [
              ['card_demo', '💳', 'Kartla öde', 'Deneme modu: gerçek ödeme alınmaz'],
              ['pay_at_pickup', '💵', 'Teslimde öde', 'Kantinde nakit veya kartla'],
            ] as const
          ).map(([id, icon, title, sub]) => (
            <button
              key={id}
              onClick={() => setMethod(id)}
              className={`flex w-full items-center gap-3 rounded-2xl p-3.5 text-left ring-1 ${
                method === id ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-white ring-stone-200'
              }`}
            >
              <span className="text-2xl">{icon}</span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-xs text-stone-500">{sub}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <label className="mb-2 block font-bold" htmlFor="note">
          Not <span className="text-sm font-normal text-stone-500">(isteğe bağlı)</span>
        </label>
        <textarea
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, 200))}
          rows={2}
          placeholder="Örn: tost iyi kızarsın"
          className="w-full rounded-xl border-0 bg-white p-3 text-[16px] ring-1 ring-stone-300 focus:ring-2 focus:ring-brand-500 focus:outline-none"
        />
      </section>

      {error && <div className="mt-4"><ErrorBox text={error} /></div>}

      <div className="fixed inset-x-0 bottom-[68px] z-30 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-4">
          <div>
            <p className="text-xs text-stone-500">Toplam</p>
            <p className="text-xl font-extrabold">{formatTL(total)}</p>
          </div>
          <Button size="lg" className="flex-1" onClick={submit} loading={busy} disabled={hasProblem || !accepting || slots.length === 0}>
            {!accepting ? 'Kantin sipariş almıyor' : !user ? 'Giriş yap ve sipariş ver' : method === 'card_demo' ? 'Ödemeye geç' : 'Siparişi ver'}
          </Button>
        </div>
      </div>
    </div>
  )
}
