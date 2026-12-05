import type { ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useSettings } from '../hooks/data'
import { backend, errorMessage } from '../lib/backend'
import { useToast } from '../state/toast'
import { DemoBanner } from './DemoBanner'
import { Icon, Toggle } from './ui'

const NAV: { to: string; label: string; icon: (c?: string) => ReactNode; end?: boolean }[] = [
  { to: '/kantin', label: 'Siparişler', icon: Icon.receipt, end: true },
  { to: '/kantin/menu', label: 'Menü', icon: Icon.menu },
  { to: '/kantin/raporlar', label: 'Raporlar', icon: Icon.chart },
  { to: '/kantin/ayarlar', label: 'Ayarlar', icon: Icon.settings },
]

export function AdminLayout() {
  const settings = useSettings()
  const toast = useToast()

  const setAccepting = async (v: boolean) => {
    if (!settings.data) return
    try {
      await backend.saveSettings({ ...settings.data, acceptingOrders: v })
      toast(v ? 'Sipariş alımı açıldı' : 'Sipariş alımı durduruldu', v ? 'success' : 'info')
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <div className="min-h-dvh bg-stone-100 pb-24 md:pb-0">
      <DemoBanner />
      <div className="md:flex">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-stone-200 bg-white p-4 md:flex">
          <div className="mb-6 flex items-center gap-2.5 px-2">
            <img src="./icon-192.png" alt="" className="h-9 w-9 rounded-xl" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{settings.data?.canteenName ?? 'Kantin'}</p>
              <p className="text-xs text-stone-500">Kantin paneli</p>
            </div>
          </div>
          <nav className="space-y-1">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-stone-600 hover:bg-stone-50'}`
                }
              >
                {n.icon('h-5 w-5')}
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto space-y-1 text-sm">
            <Link to="/" className="block rounded-xl px-3 py-2 font-medium text-stone-600 hover:bg-stone-50">
              👀 Öğrenci görünümü
            </Link>
            <button onClick={() => backend.signOut()} className="block w-full rounded-xl px-3 py-2 text-left font-medium text-rose-600 hover:bg-rose-50">
              ↩️ Çıkış yap
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-stone-200 bg-white/95 px-4 py-2.5 backdrop-blur">
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <img src="./icon-192.png" alt="" className="h-8 w-8 rounded-lg" />
              <p className="truncate text-sm font-bold">{settings.data?.canteenName ?? 'Kantin'}</p>
            </div>
            <div className="hidden md:block" />
            {settings.data && (
              <label className="flex items-center gap-2.5 text-sm font-semibold">
                <span className={settings.data.acceptingOrders ? 'text-emerald-700' : 'text-stone-500'}>
                  {settings.data.acceptingOrders ? 'Sipariş alıyor' : 'Sipariş kapalı'}
                </span>
                <Toggle checked={settings.data.acceptingOrders} onChange={setAccepting} label="Sipariş alımı" />
              </label>
            )}
          </header>
          <main className="mx-auto max-w-6xl p-4">
            <Outlet />
          </main>
        </div>
      </div>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white md:hidden">
        <div className="flex">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'text-brand-600' : 'text-stone-500'}`
              }
            >
              {n.icon()}
              {n.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
