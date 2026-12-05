import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, Card, EmptyState, ErrorBox, Icon, Loading, StatusBadge } from '../../components/ui'
import { useMenu } from '../../hooks/data'
import { useLive } from '../../hooks/useLive'
import { backend, errorMessage } from '../../lib/backend'
import { PAYMENT_LABEL, formatDateTime, formatTL, orderNo } from '../../lib/format'
import { askNotificationPermission, notificationPermission } from '../../lib/notify'
import type { OrderStatus } from '../../lib/types'
import { useCart } from '../../state/cart'
import { useToast } from '../../state/toast'

const STEPS: { status: OrderStatus; label: string; icon: string }[] = [
  { status: 'received', label: 'Alındı', icon: '📝' },
  { status: 'preparing', label: 'Hazırlanıyor', icon: '🍳' },
  { status: 'ready', label: 'Hazır', icon: '✅' },
  { status: 'delivered', label: 'Teslim edildi', icon: '🤝' },
]

export function OrderPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const isNew = params.get('yeni') === '1'
  const navigate = useNavigate()
  const toast = useToast()
  const cart = useCart()
  const menu = useMenu()
  const fetcher = useCallback(() => backend.getOrder(id), [id])
  const { data: order, loading, error, reload } = useLive(fetcher, ['orders'], [id])
  const [perm, setPerm] = useState(notificationPermission())
  const [cancelling, setCancelling] = useState(false)

  if (loading && order === undefined) return <Loading />
  if (error) return <div className="p-4"><ErrorBox text={error} onRetry={reload} /></div>
  if (!order) {
    return (
      <EmptyState icon="🤔" title="Sipariş bulunamadı" action={<Link to="/siparislerim"><Button variant="secondary">Siparişlerime git</Button></Link>} />
    )
  }

  const stepIndex = STEPS.findIndex((s) => s.status === order.status)
  const cancelled = order.status === 'cancelled'

  const cancel = async () => {
    if (!confirm('Siparişi iptal etmek istediğine emin misin?')) return
    setCancelling(true)
    try {
      await backend.cancelMyOrder(order.id)
      toast('Sipariş iptal edildi.', 'info')
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setCancelling(false)
    }
  }

  const reorder = () => {
    const n = cart.loadFromOrder(order.items, menu.data?.products ?? [])
    if (n === 0) return toast('Bu siparişteki ürünler şu an mevcut değil.', 'error')
    toast(n < order.items.length ? 'Bazı ürünler tükendiği için eklenemedi.' : 'Ürünler sepete eklendi', n < order.items.length ? 'info' : 'success')
    navigate('/sepet')
  }

  return (
    <div className="px-4 pt-4 pb-10">
      <Link to="/siparislerim" className="-ml-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-stone-600">
        {Icon.back()} Siparişlerim
      </Link>

      {isNew && order.status === 'received' && (
        <div className="mt-3 text-center">
          <div className="text-5xl">🎉</div>
          <h1 className="mt-2 text-2xl font-extrabold">Siparişin alındı!</h1>
          <p className="text-sm text-stone-500">Hazır olunca bu ekranda göreceksin.</p>
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200">
        <div className="grid grid-cols-2 divide-x divide-dashed divide-stone-200 text-center">
          <div className="p-5">
            <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Sipariş no</p>
            <p className="mt-1 text-4xl font-black tracking-tight text-stone-900">{orderNo(order.number)}</p>
          </div>
          <div className="bg-brand-50 p-5">
            <p className="text-xs font-semibold tracking-wide text-brand-700 uppercase">Teslim kodu</p>
            <p className="mt-1 font-mono text-4xl font-black tracking-widest text-brand-700">{order.code}</p>
          </div>
        </div>
        <div className="border-t border-dashed border-stone-200 px-5 py-3 text-center text-sm text-stone-600">
          <b>{order.slotName}</b> · Kantinde sipariş numaranı ve kodunu söyle
        </div>
      </div>

      <Card className="mt-4">
        {cancelled ? (
          <div className="flex items-center gap-3">
            <span className="text-3xl">❌</span>
            <div>
              <p className="font-bold text-rose-700">Sipariş iptal edildi</p>
              {order.paymentMethod === 'card_demo' && <p className="text-sm text-stone-500">Kartla ödenen tutar iade edilir (deneme).</p>}
            </div>
          </div>
        ) : (
          <ol className="flex justify-between">
            {STEPS.map((s, i) => {
              const done = i <= stepIndex
              const current = i === stepIndex
              return (
                <li key={s.status} className="relative flex flex-1 flex-col items-center text-center">
                  {i > 0 && (
                    <span className={`absolute top-5 right-1/2 h-1 w-full -translate-y-1/2 ${i <= stepIndex ? 'bg-emerald-500' : 'bg-stone-200'}`} />
                  )}
                  <span
                    className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-lg ${
                      done ? 'bg-emerald-500' : 'bg-stone-100 grayscale'
                    } ${current && order.status !== 'delivered' ? 'ring-4 ring-emerald-200' : ''}`}
                  >
                    {s.icon}
                  </span>
                  <span className={`mt-1.5 text-xs font-semibold ${done ? 'text-stone-900' : 'text-stone-400'}`}>{s.label}</span>
                </li>
              )
            })}
          </ol>
        )}
        {order.status === 'ready' && (
          <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-800">
            Siparişin hazır! Kantine gelip kodunu söyleyebilirsin.
          </p>
        )}
      </Card>

      {isNew && !cancelled && perm === 'default' && (
        <Card className="mt-4 flex items-center gap-3">
          <span className="text-3xl">🔔</span>
          <div className="flex-1">
            <p className="font-semibold">Hazır olunca haber verelim mi?</p>
            <p className="text-xs text-stone-500">Bildirim izni ver, siparişin hazır olunca telefonun titresin.</p>
          </div>
          <Button size="sm" onClick={async () => setPerm(await askNotificationPermission())}>
            İzin ver
          </Button>
        </Card>
      )}

      <Card className="mt-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">Sipariş detayı</h2>
          <StatusBadge status={order.status} />
        </div>
        <ul className="mt-3 divide-y divide-stone-100">
          {order.items.map((it, i) => (
            <li key={i} className="flex justify-between gap-3 py-2 text-sm">
              <span>
                <b>{it.qty} ×</b> {it.name}
                {it.options.length > 0 && <span className="block text-stone-500">{it.options.map((o) => o.choiceName).join(', ')}</span>}
              </span>
              <span className="font-semibold whitespace-nowrap">{formatTL(it.lineTotal)}</span>
            </li>
          ))}
        </ul>
        {order.note && <p className="mt-2 rounded-lg bg-stone-50 p-2 text-sm text-stone-600">📝 {order.note}</p>}
        <div className="mt-3 flex justify-between border-t border-stone-100 pt-3 font-bold">
          <span>Toplam</span>
          <span>{formatTL(order.total)}</span>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          {PAYMENT_LABEL[order.paymentMethod]} · {formatDateTime(order.createdAt)}
        </p>
      </Card>

      <div className="mt-5 space-y-2.5">
        {order.status === 'received' && (
          <Button variant="secondary" className="w-full text-rose-600" onClick={cancel} loading={cancelling}>
            Siparişi iptal et
          </Button>
        )}
        {(order.status === 'delivered' || order.status === 'cancelled') && (
          <Button variant="secondary" className="w-full" onClick={reorder}>
            🔁 Tekrar sipariş ver
          </Button>
        )}
        <Link to="/" className="block">
          <Button variant="ghost" className="w-full">
            Menüye dön
          </Button>
        </Link>
      </div>
    </div>
  )
}
