import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Card, ErrorBox, Loading, Sheet, StatusBadge, inputClass } from '../../components/ui'
import { useSettings } from '../../hooks/data'
import { useLive } from '../../hooks/useLive'
import { backend, errorMessage } from '../../lib/backend'
import { endOfDay, formatTL, formatTime, orderNo, startOfDay } from '../../lib/format'
import { playDing, showNotification } from '../../lib/notify'
import type { Order, OrderStatus } from '../../lib/types'
import { useToast } from '../../state/toast'

type Column = 'received' | 'preparing' | 'ready'
const COLUMNS: { id: Column; title: string; empty: string; accent: string }[] = [
  { id: 'received', title: 'Yeni', empty: 'Yeni sipariş yok', accent: 'bg-sky-500' },
  { id: 'preparing', title: 'Hazırlanıyor', empty: 'Hazırlanan sipariş yok', accent: 'bg-amber-500' },
  { id: 'ready', title: 'Hazır · teslim bekliyor', empty: 'Bekleyen yok', accent: 'bg-emerald-500' },
]

const SOUND_KEY = 'kantin.admin.sound'

export function OrdersBoardPage() {
  const toast = useToast()
  const settings = useSettings()
  const fetcher = useCallback(() => backend.listOrders({ from: startOfDay().toISOString(), to: endOfDay().toISOString() }), [])
  const { data, loading, error, reload } = useLive(fetcher, ['orders'])
  const [slot, setSlot] = useState<string>('all')
  const [tab, setTab] = useState<Column>('received')
  const [query, setQuery] = useState('')
  const [deliver, setDeliver] = useState<Order | null>(null)
  const [sound, setSound] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off')
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const [showDone, setShowDone] = useState(false)
  const [, tick] = useState(0)
  const known = useRef<Set<string> | null>(null)

  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000)
    return () => clearInterval(t)
  }, [])

  // Yeni sipariş gelince ses + vurgu
  useEffect(() => {
    if (!data) return
    const ids = new Set(data.map((o) => o.id))
    if (known.current) {
      const added = data.filter((o) => !known.current!.has(o.id) && o.status === 'received')
      if (added.length) {
        if (sound) playDing(2)
        setFresh((f) => new Set([...f, ...added.map((o) => o.id)]))
        setTimeout(() => setFresh((f) => new Set([...f].filter((id) => !added.some((a) => a.id === id)))), 8000)
        if (document.hidden) void showNotification('Yeni sipariş', added.map((o) => orderNo(o.number)).join(', '), 'new-order')
      }
    }
    known.current = ids
  }, [data, sound])

  const toggleSound = () => {
    const v = !sound
    setSound(v)
    localStorage.setItem(SOUND_KEY, v ? 'on' : 'off')
    if (v) playDing(1)
  }

  const orders = data ?? []
  const q = query.trim().replace('#', '')
  const filtered = orders.filter(
    (o) => (slot === 'all' || o.slotId === slot) && (!q || String(o.number).padStart(3, '0').includes(q) || o.code.includes(q)),
  )
  const by = (s: OrderStatus) => filtered.filter((o) => o.status === s).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const done = filtered.filter((o) => o.status === 'delivered' || o.status === 'cancelled').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const stats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled')
    return {
      count: valid.length,
      pending: orders.filter((o) => o.status === 'received' || o.status === 'preparing').length,
      revenue: valid.reduce((s, o) => s + o.total, 0),
    }
  }, [orders])

  const slots = [...(settings.data?.slots ?? [])].sort((a, b) => a.sort - b.sort)
  const activeCount = (sid: string) => orders.filter((o) => o.slotId === sid && ['received', 'preparing', 'ready'].includes(o.status)).length

  const setStatus = async (o: Order, status: OrderStatus) => {
    try {
      await backend.setOrderStatus(o.id, status)
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const cancel = async (o: Order) => {
    if (!confirm(`${orderNo(o.number)} numaralı sipariş iptal edilsin mi?`)) return
    await setStatus(o, 'cancelled')
  }

  if (loading && !data) return <Loading text="Siparişler yükleniyor…" />
  if (error) return <ErrorBox text={error} onRetry={reload} />

  const renderCard = (o: Order) => (
    <OrderCard
      key={o.id}
      o={o}
      fresh={fresh.has(o.id)}
      onStart={() => setStatus(o, 'preparing')}
      onReady={() => setStatus(o, 'ready')}
      onDeliver={() => setDeliver(o)}
      onCancel={() => cancel(o)}
    />
  )

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Bugünün siparişleri</h1>
          <p className="text-sm text-stone-500">
            {stats.count} sipariş · {stats.pending} bekleyen · {formatTL(stats.revenue)} ciro
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="No veya kod ara"
            inputMode="numeric"
            className={`${inputClass} !w-40 !py-2`}
          />
          <Button variant="secondary" size="sm" onClick={toggleSound} className="!h-10" aria-label="Yeni sipariş sesi">
            {sound ? '🔔 Ses açık' : '🔕 Ses kapalı'}
          </Button>
        </div>
      </div>

      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
        {[{ id: 'all', name: 'Tüm teneffüsler', n: orders.filter((o) => ['received', 'preparing', 'ready'].includes(o.status)).length }, ...slots.map((s) => ({ id: s.id, name: s.name, n: activeCount(s.id) }))].map((s) => (
          <button
            key={s.id}
            onClick={() => setSlot(s.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap ring-1 ${
              slot === s.id ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-700 ring-stone-200'
            }`}
          >
            {s.name} <span className="opacity-70">({s.n})</span>
          </button>
        ))}
      </div>

      {/* Mobil: sekmeler */}
      <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-stone-200/70 p-1 lg:hidden">
        {COLUMNS.map((c) => (
          <button
            key={c.id}
            onClick={() => setTab(c.id)}
            className={`rounded-lg py-2 text-sm font-semibold ${tab === c.id ? 'bg-white shadow-sm' : 'text-stone-600'}`}
          >
            {c.id === 'ready' ? 'Hazır' : c.title} ({by(c.id).length})
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {COLUMNS.map((c) => {
          const list = by(c.id)
          return (
            <section key={c.id} className={`${tab === c.id ? 'block' : 'hidden'} lg:block`}>
              <h2 className="mb-2 hidden items-center gap-2 font-bold lg:flex">
                <span className={`h-2.5 w-2.5 rounded-full ${c.accent}`} />
                {c.title} <span className="text-stone-400">({list.length})</span>
              </h2>
              <div className="space-y-3">
                {list.length ? list.map(renderCard) : <p className="rounded-2xl border-2 border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">{c.empty}</p>}
              </div>
            </section>
          )
        })}
      </div>

      <div className="mt-8">
        <button onClick={() => setShowDone((v) => !v)} className="text-sm font-semibold text-stone-600">
          {showDone ? '▾' : '▸'} Teslim edilen ve iptal edilenler ({done.length})
        </button>
        {showDone && (
          <div className="mt-3 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
            {done.length === 0 && <p className="p-4 text-sm text-stone-500">Henüz yok</p>}
            {done.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 border-b border-stone-100 px-4 py-2.5 text-sm last:border-0">
                <span className="font-bold">{orderNo(o.number)}</span>
                <span className="flex-1 truncate text-stone-600">
                  {o.userName} · {o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                </span>
                <span className="font-semibold">{formatTL(o.total)}</span>
                <StatusBadge status={o.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <DeliverSheet order={deliver} onClose={() => setDeliver(null)} onConfirm={async (o) => {
        await setStatus(o, 'delivered')
        setDeliver(null)
        toast(`${orderNo(o.number)} teslim edildi`, 'success')
      }} />
    </div>
  )
}

function minutesAgo(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'şimdi'
  if (m < 60) return `${m} dk önce`
  return formatTime(iso)
}

function OrderCard({
  o,
  fresh,
  onStart,
  onReady,
  onDeliver,
  onCancel,
}: {
  o: Order
  fresh: boolean
  onStart: () => void
  onReady: () => void
  onDeliver: () => void
  onCancel: () => void
}) {
  return (
    <Card className={`!p-0 overflow-hidden transition ${fresh ? 'ring-4 ring-sky-300' : ''}`}>
      <div className="flex items-start justify-between gap-2 px-4 pt-3">
        <div>
          <p className="text-3xl leading-none font-black">{orderNo(o.number)}</p>
          <p className="mt-1 text-sm text-stone-600">
            {o.userName} · <span className="text-stone-400">{minutesAgo(o.createdAt)}</span>
          </p>
        </div>
        <span className="shrink-0 rounded-lg bg-stone-900 px-2 py-1 text-xs font-bold whitespace-nowrap text-white">{o.slotName}</span>
      </div>
      <ul className="mt-2 space-y-1 px-4">
        {o.items.map((it, i) => (
          <li key={i} className="text-[15px]">
            <b className="text-brand-700">{it.qty}×</b> <b>{it.name}</b>
            {it.options.length > 0 && <span className="text-stone-600"> — {it.options.map((x) => x.choiceName).join(', ')}</span>}
          </li>
        ))}
      </ul>
      {o.note && <p className="mx-4 mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900">📝 {o.note}</p>}
      <div className="mt-3 flex items-center justify-between px-4 text-sm">
        <span className="font-bold">{formatTL(o.total)}</span>
        {o.paymentStatus === 'paid' ? (
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">Ödendi</span>
        ) : (
          <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">Teslimde tahsil et</span>
        )}
      </div>
      <div className="mt-3 flex gap-2 border-t border-stone-100 bg-stone-50 p-3">
        {o.status === 'received' && (
          <>
            <Button className="flex-1" onClick={onStart}>Hazırlamaya başla</Button>
            <Button variant="ghost" className="text-rose-600" onClick={onCancel}>İptal</Button>
          </>
        )}
        {o.status === 'preparing' && (
          <>
            <Button variant="success" className="flex-1" onClick={onReady}>✓ Hazır</Button>
            <Button variant="ghost" className="text-rose-600" onClick={onCancel}>İptal</Button>
          </>
        )}
        {o.status === 'ready' && (
          <Button variant="primary" className="flex-1 !bg-stone-900 hover:!bg-stone-800" onClick={onDeliver}>🤝 Teslim et</Button>
        )}
      </div>
    </Card>
  )
}

function DeliverSheet({ order, onClose, onConfirm }: { order: Order | null; onClose: () => void; onConfirm: (o: Order) => Promise<void> }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setCode('')
    setErr(null)
  }, [order])

  if (!order) return null
  const confirmWith = async (skipCheck: boolean) => {
    if (!skipCheck && code.trim() !== order.code) {
      setErr('Kod eşleşmedi. Öğrenciden kodu tekrar iste.')
      return
    }
    setBusy(true)
    await onConfirm(order)
    setBusy(false)
  }

  return (
    <Sheet open onClose={onClose} title={`${orderNo(order.number)} teslim et`}>
      <p className="text-sm text-stone-600">
        {order.userName} · {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
      </p>
      {order.paymentStatus !== 'paid' && (
        <p className="mt-3 rounded-xl bg-amber-100 p-3 text-center font-bold text-amber-900">Tahsil edilecek: {formatTL(order.total)}</p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void confirmWith(false)
        }}
        className="mt-4"
      >
        <label className="block text-sm font-semibold">Öğrencinin söylediği 4 haneli teslim kodu</label>
        <input
          autoFocus
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, '').slice(0, 4))
            setErr(null)
          }}
          inputMode="numeric"
          className={`${inputClass} mt-1.5 text-center font-mono !text-3xl tracking-[0.5em]`}
          placeholder="••••"
          aria-label="Teslim kodu"
        />
        {err && <p className="mt-2 text-sm font-semibold text-rose-600">{err}</p>}
        <Button type="submit" size="lg" className="mt-4 w-full" disabled={code.length !== 4} loading={busy}>
          Kodu doğrula ve teslim et
        </Button>
      </form>
      <button onClick={() => void confirmWith(true)} className="mt-3 w-full text-center text-sm text-stone-500 underline">
        Kodu sormadan teslim et
      </button>
    </Sheet>
  )
}
