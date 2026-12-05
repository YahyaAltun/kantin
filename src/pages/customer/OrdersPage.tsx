import { Link, useNavigate } from 'react-router-dom'
import { Button, EmptyState, ErrorBox, Loading, StatusBadge } from '../../components/ui'
import { useMenu } from '../../hooks/data'
import { useLive } from '../../hooks/useLive'
import { backend } from '../../lib/backend'
import { formatDateTime, formatTL, orderNo } from '../../lib/format'
import type { Order } from '../../lib/types'
import { useAuth } from '../../state/auth'
import { useCart } from '../../state/cart'
import { useToast } from '../../state/toast'

const ACTIVE = new Set(['received', 'preparing', 'ready'])

export function OrdersPage() {
  const { user } = useAuth()
  if (!user) {
    return (
      <div className="px-4 pt-6">
        <h1 className="text-2xl font-extrabold">Siparişlerim</h1>
        <EmptyState
          icon="🧾"
          title="Siparişlerini görmek için giriş yap"
          action={
            <Link to="/giris?next=/siparislerim">
              <Button>Giriş yap</Button>
            </Link>
          }
        />
      </div>
    )
  }
  return <OrdersList />
}

function OrdersList() {
  const { data, loading, error, reload } = useLive(() => backend.listMyOrders(), ['orders'])
  const menu = useMenu()
  const cart = useCart()
  const toast = useToast()
  const navigate = useNavigate()

  const reorder = (o: Order) => {
    const n = cart.loadFromOrder(o.items, menu.data?.products ?? [])
    if (n === 0) return toast('Bu siparişteki ürünler şu an mevcut değil.', 'error')
    toast(n < o.items.length ? 'Bazı ürünler tükendiği için eklenemedi.' : 'Ürünler sepete eklendi', n < o.items.length ? 'info' : 'success')
    navigate('/sepet')
  }

  const active = (data ?? []).filter((o) => ACTIVE.has(o.status))
  const past = (data ?? []).filter((o) => !ACTIVE.has(o.status))

  return (
    <div className="px-4 pt-6 pb-6">
      <h1 className="text-2xl font-extrabold">Siparişlerim</h1>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="mt-4"><ErrorBox text={error} onRetry={reload} /></div>
      ) : !data?.length ? (
        <EmptyState icon="🧾" title="Henüz siparişin yok" text="İlk siparişini verdiğinde burada görünecek." action={<Link to="/"><Button>Menüye git</Button></Link>} />
      ) : (
        <>
          {active.length > 0 && (
            <section className="mt-4">
              <h2 className="mb-2 text-sm font-bold tracking-wide text-stone-500 uppercase">Aktif</h2>
              <div className="space-y-2.5">
                {active.map((o) => (
                  <Link
                    key={o.id}
                    to={`/siparis/${o.id}`}
                    className={`block rounded-2xl p-4 shadow-sm ring-2 ${o.status === 'ready' ? 'bg-emerald-50 ring-emerald-400' : 'bg-white ring-brand-200'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-2xl font-black">{orderNo(o.number)}</span>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="mt-1 text-sm text-stone-600">
                      {o.slotName} · Kod: <b className="font-mono">{o.code}</b>
                    </p>
                    <p className="mt-1 line-clamp-1 text-sm text-stone-500">{summary(o)}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {past.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 text-sm font-bold tracking-wide text-stone-500 uppercase">Önceki siparişler</h2>
              <div className="space-y-2.5">
                {past.map((o) => (
                  <div key={o.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70">
                    <Link to={`/siparis/${o.id}`} className="block">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">
                          {orderNo(o.number)} <span className="font-normal text-stone-500">· {formatDateTime(o.createdAt)}</span>
                        </span>
                        <StatusBadge status={o.status} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-stone-600">{summary(o)}</p>
                    </Link>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-bold">{formatTL(o.total)}</span>
                      <Button size="sm" variant="secondary" onClick={() => reorder(o)}>
                        🔁 Tekrar sipariş ver
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

const summary = (o: Order) => o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')
