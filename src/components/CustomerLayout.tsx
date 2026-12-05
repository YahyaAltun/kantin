import { useEffect, useRef, type ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useLive } from '../hooks/useLive'
import { backend } from '../lib/backend'
import { orderNo } from '../lib/format'
import { playDing, showNotification, vibrate } from '../lib/notify'
import type { OrderStatus } from '../lib/types'
import { useAuth } from '../state/auth'
import { useCart } from '../state/cart'
import { useToast } from '../state/toast'
import { DemoBanner } from './DemoBanner'
import { Icon } from './ui'

export function CustomerLayout() {
  const { user } = useAuth()
  return (
    <div className="min-h-dvh pb-24">
      <DemoBanner />
      <main className="mx-auto w-full max-w-2xl">
        <Outlet />
      </main>
      <BottomNav />
      {user?.role === 'customer' && <OrderWatcher key={user.id} />}
    </div>
  )
}

function BottomNav() {
  const { count } = useCart()
  const item = (to: string, label: string, icon: ReactNode, badge?: number) => (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'text-brand-600' : 'text-stone-500'}`
      }
    >
      <span className="relative">
        {icon}
        {!!badge && (
          <span key={badge} className="animate-pop absolute -top-1.5 -right-2.5 min-w-5 rounded-full bg-brand-600 px-1 text-center text-[11px] leading-5 text-white">
            {badge}
          </span>
        )}
      </span>
      {label}
    </NavLink>
  )
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl">
        {item('/', 'Menü', Icon.menu())}
        {item('/sepet', 'Sepet', Icon.cart(), count)}
        {item('/siparislerim', 'Siparişlerim', Icon.receipt())}
        {item('/hesap', 'Hesabım', Icon.user())}
      </div>
    </nav>
  )
}

/** Öğrencinin siparişi "Hazır" olunca bildirim + titreşim + ses */
function OrderWatcher() {
  const toast = useToast()
  const { data } = useLive(() => backend.listMyOrders(), ['orders'])
  const prev = useRef<Map<string, OrderStatus> | null>(null)

  useEffect(() => {
    if (!data) return
    const next = new Map(data.map((o) => [o.id, o.status]))
    if (prev.current) {
      for (const o of data) {
        const before = prev.current.get(o.id)
        if (before && before !== o.status && o.status === 'ready') {
          const msg = `${orderNo(o.number)} numaralı siparişin hazır! Teslim kodun: ${o.code}`
          toast(msg, 'success')
          vibrate()
          playDing(3)
          void showNotification('Siparişin hazır 🎉', msg, o.id)
        }
      }
    }
    prev.current = next
  }, [data, toast])

  return null
}
