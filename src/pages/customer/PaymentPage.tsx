import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button, ErrorBox, Icon, Loading } from '../../components/ui'
import { useMenu, useSettings } from '../../hooks/data'
import { backend, errorMessage } from '../../lib/backend'
import { formatTL, round2 } from '../../lib/format'
import { resolveLines, useCart } from '../../state/cart'
import { toOrderInput } from './CartPage'

/**
 * DENEME ödeme ekranı. Kart bilgisi istenmez, gerçek ödeme yapılmaz.
 * Gerçek ödeme (iyzico/PayTR) eklendiğinde bu ekran sağlayıcının güvenli ödeme sayfasına yönlendirecek.
 */
export function PaymentPage() {
  const cart = useCart()
  const menu = useMenu()
  const settings = useSettings()
  const navigate = useNavigate()
  const [stage, setStage] = useState<'idle' | 'processing'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [placedId, setPlacedId] = useState<string | null>(null)

  const lines = useMemo(() => resolveLines(cart.lines, menu.data?.products ?? []), [cart.lines, menu.data])
  const total = round2(lines.reduce((s, l) => s + l.lineTotal, 0))

  // Sipariş verildiyse sepet boşalsa bile sipariş ekranına git (sepete değil)
  if (placedId) return <Navigate to={`/siparis/${placedId}?yeni=1`} replace />
  if (!cart.checkout || !cart.lines.length) return <Navigate to="/sepet" replace />
  if (menu.loading && !menu.data) return <Loading />

  const slotName = settings.data?.slots.find((s) => s.id === cart.checkout!.slotId)?.name

  const pay = async () => {
    setError(null)
    setStage('processing')
    try {
      await new Promise((r) => setTimeout(r, 1400)) // ödeme sağlayıcısı beklemesi (simülasyon)
      const order = await backend.placeOrder({ items: toOrderInput(lines), ...cart.checkout! })
      setPlacedId(order.id)
      cart.clear()
      cart.setCheckout(null)
    } catch (e) {
      setError(errorMessage(e))
      setStage('idle')
    }
  }

  return (
    <div className="px-4 pt-4 pb-10">
      <button onClick={() => navigate('/sepet')} className="-ml-2 flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-stone-600">
        {Icon.back()} Sepete dön
      </button>
      <h1 className="mt-2 text-2xl font-extrabold">Ödeme</h1>

      <div className="mt-5 rounded-3xl bg-gradient-to-br from-stone-800 to-stone-950 p-5 text-white shadow-xl">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold opacity-80">Deneme kartı</span>
          <span className="rounded-md bg-amber-400 px-2 py-0.5 text-xs font-bold text-stone-900">TEST</span>
        </div>
        <div className="mt-8 font-mono text-xl tracking-widest opacity-90">•••• •••• •••• 0000</div>
        <div className="mt-4 flex justify-between text-xs opacity-70">
          <span>KANTİN DEMO</span>
          <span>12/30</span>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-900 ring-1 ring-amber-200">
        <b>Deneme sürümü:</b> Kart bilgisi istenmez ve gerçek ödeme alınmaz. Canlı sürümde bu adımda güvenli ödeme sayfası açılacak.
      </div>

      <dl className="mt-5 space-y-2 rounded-2xl bg-white p-4 text-sm ring-1 ring-stone-200">
        <div className="flex justify-between">
          <dt className="text-stone-500">Ürünler</dt>
          <dd>{cart.count} adet</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-stone-500">Teslim</dt>
          <dd>{slotName ?? '—'}</dd>
        </div>
        <div className="flex justify-between border-t border-stone-100 pt-2 text-base font-bold">
          <dt>Ödenecek tutar</dt>
          <dd>{formatTL(total)}</dd>
        </div>
      </dl>

      {error && (
        <div className="mt-4">
          <ErrorBox text={`${error} Ödeme alınmadı.`} />
        </div>
      )}

      <Button size="lg" className="mt-6 w-full" onClick={pay} loading={stage === 'processing'}>
        {stage === 'processing' ? 'Ödeme işleniyor…' : `${formatTL(total)} öde (deneme)`}
      </Button>
    </div>
  )
}
