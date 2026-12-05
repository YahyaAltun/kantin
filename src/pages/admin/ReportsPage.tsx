import { useCallback, useMemo, useState } from 'react'
import { BarList, ColumnChart, Heatmap, StatTile, TableView } from '../../components/charts'
import { Button, Card, ErrorBox, Loading } from '../../components/ui'
import { useMenu } from '../../hooks/data'
import { useLive } from '../../hooks/useLive'
import { backend } from '../../lib/backend'
import { PAYMENT_LABEL, STATUS_LABEL, addDays, endOfDay, formatTL, localDate, orderNo, startOfDay } from '../../lib/format'
import { matchProducts } from '../../lib/search'
import type { Order, ProductRequest, SearchLog } from '../../lib/types'

type Preset = 'today' | '7' | '30'
const PRESETS: { id: Preset; label: string }[] = [
  { id: 'today', label: 'Bugün' },
  { id: '7', label: 'Son 7 gün' },
  { id: '30', label: 'Son 30 gün' },
]
const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']
const DAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`

function rangeFor(p: Preset) {
  const to = endOfDay()
  const days = p === 'today' ? 1 : Number(p)
  const from = startOfDay(addDays(new Date(), -(days - 1)))
  const prevFrom = startOfDay(addDays(from, -days))
  return { from, to, prevFrom, days }
}

const pct = (a: number, b: number) => (b > 0 ? ((a - b) / b) * 100 : null)

export function ReportsPage() {
  const [preset, setPreset] = useState<Preset>('30')
  const menu = useMenu()
  const fetcher = useCallback(async () => {
    const r = rangeFor(preset)
    const range = { from: r.from.toISOString(), to: r.to.toISOString() }
    const [orders, searches, requests] = await Promise.all([
      backend.listOrders({ from: r.prevFrom.toISOString(), to: range.to }),
      backend.listSearchLogs(range),
      backend.listProductRequests(range),
    ])
    return { r, orders, searches, requests }
  }, [preset])
  const { data, loading, error, reload } = useLive(fetcher, ['orders'], [preset])

  if (!data && loading) return <Loading text="Raporlar hazırlanıyor…" />
  if (error) return <ErrorBox text={error} onRetry={reload} />
  if (!data) return null

  return (
    <div className="pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Raporlar</h1>
          {backend.mode === 'demo' && <p className="text-sm text-stone-500">Deneme sürümü: geçmiş günler örnek verilerle doldurulmuştur.</p>}
        </div>
      </div>

      {/* Filtre satırı: tüm raporları kapsar */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-stone-200/70 p-1">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPreset(p.id)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold ${preset === p.id ? 'bg-white shadow-sm' : 'text-stone-600'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <Button size="sm" variant="secondary" className="ml-auto" onClick={() => exportCsv(data.orders.filter((o) => o.createdAt >= data.r.from.toISOString()), preset)}>
          ⬇️ Excel'e aktar
        </Button>
      </div>

      <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
        <Report data={data} productsData={menu.data} />
      </div>
    </div>
  )
}

function Report({
  data,
  productsData,
}: {
  data: { r: ReturnType<typeof rangeFor>; orders: Order[]; searches: SearchLog[]; requests: ProductRequest[] }
  productsData: ReturnType<typeof useMenu>['data']
}) {
  const { r, searches, requests } = data
  const fromIso = r.from.toISOString()
  const all = data.orders.filter((o) => o.createdAt >= fromIso)
  const prev = data.orders.filter((o) => o.createdAt < fromIso)
  const orders = all.filter((o) => o.status !== 'cancelled')
  const prevValid = prev.filter((o) => o.status !== 'cancelled')

  const revenue = orders.reduce((s, o) => s + o.total, 0)
  const prevRevenue = prevValid.reduce((s, o) => s + o.total, 0)
  const avg = orders.length ? revenue / orders.length : 0
  const prevAvg = prevValid.length ? prevRevenue / prevValid.length : 0
  const cancelRate = all.length ? ((all.length - orders.length) / all.length) * 100 : 0

  // ---- Saatler ----
  const hours = useMemo(() => {
    const counts = new Map<number, number>()
    for (const o of orders) {
      const h = new Date(o.createdAt).getHours()
      counts.set(h, (counts.get(h) ?? 0) + 1)
    }
    const present = [...counts.keys()]
    const minH = Math.min(8, ...present)
    const maxH = Math.max(17, ...present)
    const list: { h: number; n: number }[] = []
    for (let h = minH; h <= maxH; h++) list.push({ h, n: counts.get(h) ?? 0 })
    return list
  }, [orders])
  const peakHour = hours.reduce((m, x) => (x.n > m.n ? x : m), { h: -1, n: 0 })

  const heat = useMemo(() => {
    const cols = hours.map((x) => x.h)
    const grid = DAYS.map(() => cols.map(() => 0))
    for (const o of orders) {
      const d = new Date(o.createdAt)
      const row = (d.getDay() + 6) % 7
      const ci = cols.indexOf(d.getHours())
      if (ci >= 0) grid[row][ci]++
    }
    const rowsIdx = DAYS.map((_, i) => i).filter((i) => i < 5 || grid[i].some((v) => v > 0))
    return { cols, rowsIdx, grid }
  }, [orders, hours])

  const bySlot = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of orders) m.set(o.slotName, (m.get(o.slotName) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [orders])

  // ---- Ürünler ----
  const products = useMemo(() => {
    const m = new Map<string, { name: string; qty: number; revenue: number }>()
    for (const o of orders)
      for (const it of o.items) {
        const e = m.get(it.productId) ?? { name: it.name, qty: 0, revenue: 0 }
        e.qty += it.qty
        e.revenue += it.lineTotal
        m.set(it.productId, e)
      }
    return [...m.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.qty - a.qty)
  }, [orders])

  // ---- Aramalar ----
  const search = useMemo(() => {
    type Agg = { n: number; spellings: Map<string, number>; requests: number; found: boolean }
    const m = new Map<string, Agg>()
    const get = (norm: string) => {
      let a = m.get(norm)
      if (!a) m.set(norm, (a = { n: 0, spellings: new Map(), requests: 0, found: false }))
      return a
    }
    for (const s of searches) {
      const a = get(s.normalized)
      a.n++
      a.spellings.set(s.term, (a.spellings.get(s.term) ?? 0) + 1)
    }
    for (const q of requests) {
      const a = get(q.normalized)
      a.requests++
      if (!a.spellings.size) a.spellings.set(q.term, 1)
    }
    const menuProducts = (productsData?.products ?? []).filter((p) => p.active)
    const cats = productsData?.categories ?? []
    const rows = [...m.entries()].map(([norm, a]) => {
      const display = [...a.spellings.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? norm
      const matched = matchProducts(norm, menuProducts, cats)
      return { norm, display, n: a.n, requests: a.requests, matched: matched.map((p) => p.name) }
    })
    const found = rows.filter((x) => x.matched.length > 0 && x.n > 0).sort((a, b) => b.n - a.n)
    const missing = rows.filter((x) => x.matched.length === 0).sort((a, b) => b.n - a.n || b.requests - a.requests)
    const zero = searches.filter((s) => s.resultCount === 0).length
    return { found, missing, total: searches.length, zeroRate: searches.length ? (zero / searches.length) * 100 : 0 }
  }, [searches, requests, productsData])

  // ---- Günlük ciro ----
  const daily = useMemo(() => {
    const list: { date: Date; revenue: number; n: number }[] = []
    for (let i = 0; i < r.days; i++) list.push({ date: addDays(r.from, i), revenue: 0, n: 0 })
    const idx = new Map(list.map((d, i) => [localDate(d.date), i]))
    for (const o of orders) {
      const i = idx.get(localDate(new Date(o.createdAt)))
      if (i !== undefined) {
        list[i].revenue += o.total
        list[i].n++
      }
    }
    return list
  }, [orders, r])

  if (all.length === 0 && searches.length === 0) {
    return (
      <Card className="mt-6 text-center">
        <p className="text-4xl">📊</p>
        <p className="mt-2 font-semibold">Bu dönemde henüz veri yok</p>
        <p className="text-sm text-stone-500">Siparişler ve aramalar geldikçe raporlar burada oluşur.</p>
      </Card>
    )
  }

  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Sipariş" value={orders.length.toLocaleString('tr-TR')} delta={pct(orders.length, prevValid.length)} />
        <StatTile label="Ciro" value={formatTL(revenue)} delta={pct(revenue, prevRevenue)} />
        <StatTile label="Ortalama sepet" value={formatTL(Math.round(avg))} delta={pct(avg, prevAvg)} />
        <StatTile label="İptal oranı" value={`%${cancelRate.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`} />
      </div>

      {/* 1) Yoğun saatler */}
      <Card className="mt-5">
        <h2 className="text-lg font-bold">Siparişlerin en yoğun geldiği saatler</h2>
        {peakHour.n > 0 ? (
          <p className="text-sm text-stone-600">
            En yoğun saat <b>{hourLabel(peakHour.h)}–{hourLabel(peakHour.h + 1)}</b>: {peakHour.n} sipariş (toplamın %
            {Math.round((peakHour.n / Math.max(1, orders.length)) * 100)}'i)
          </p>
        ) : (
          <p className="text-sm text-stone-500">Henüz sipariş yok</p>
        )}
        <div className="mt-4">
          <ColumnChart
            ariaLabel="Saatlere göre sipariş sayısı"
            data={hours.map((x) => ({ label: String(x.h).padStart(2, '0'), title: `${hourLabel(x.h)}–${hourLabel(x.h + 1)}`, value: x.n }))}
            format={(n) => `${n} sipariş`}
          />
        </div>
        <TableView headers={['Saat', 'Sipariş']} rows={hours.map((x) => [`${hourLabel(x.h)}–${hourLabel(x.h + 1)}`, x.n])} />

        {r.days > 1 && (
          <div className="mt-6">
            <h3 className="font-semibold">Gün ve saate göre yoğunluk</h3>
            <p className="mb-3 text-sm text-stone-500">Koyu kareler en kalabalık zamanlar: personel ve hazırlık planı için.</p>
            <Heatmap
              rows={heat.rowsIdx.map((i) => DAYS_SHORT[i])}
              cols={heat.cols.map((h) => String(h).padStart(2, '0'))}
              values={heat.rowsIdx.map((i) => heat.grid[i])}
              format={(ri, ci, v) => `${DAYS[heat.rowsIdx[ri]]} ${hourLabel(heat.cols[ci])}: ${v} sipariş`}
            />
            <TableView
              headers={['Gün', ...heat.cols.map((h) => hourLabel(h))]}
              rows={heat.rowsIdx.map((i) => [DAYS[i], ...heat.grid[i]])}
            />
          </div>
        )}

        {bySlot.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-3 font-semibold">Teslim zamanına göre</h3>
            <BarList rows={bySlot.map(([name, n]) => ({ key: name, label: name, value: n }))} format={(n) => `${n} sipariş`} />
          </div>
        )}
      </Card>

      {/* 2) En çok sipariş edilen ürünler */}
      <Card className="mt-5">
        <h2 className="text-lg font-bold">En çok sipariş edilen ürünler</h2>
        {products[0] && (
          <p className="text-sm text-stone-600">
            1 numara <b>{products[0].name}</b>: {products[0].qty.toLocaleString('tr-TR')} adet, {formatTL(products[0].revenue)} ciro
          </p>
        )}
        <div className="mt-4">
          <BarList
            rows={products.slice(0, 10).map((p) => ({ key: p.id, label: p.name, value: p.qty, sub: formatTL(p.revenue) }))}
            format={(n) => `${n.toLocaleString('tr-TR')} adet`}
            empty="Bu dönemde satış yok"
          />
        </div>
        <TableView
          headers={['Ürün', 'Adet', 'Ciro']}
          rows={products.map((p) => [p.name, p.qty, formatTL(p.revenue)])}
        />
      </Card>

      {/* 3) Arama analizi */}
      <Card className="mt-5">
        <h2 className="text-lg font-bold">Menüde neler aranıyor?</h2>
        <p className="text-sm text-stone-600">
          {search.total.toLocaleString('tr-TR')} arama · aramaların <b>%{Math.round(search.zeroRate)}</b>'i sonuçsuz kaldı. Farklı yazımlar
          (Tost/tost, poğaça/pogaca) tek kelime sayılır.
        </p>
        <div className="mt-5 grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-1 font-semibold">🔎 En çok aranan ürünler</h3>
            <p className="mb-3 text-xs text-stone-500">Menüde bulunan aramalar</p>
            <BarList
              rows={search.found.slice(0, 8).map((x) => ({
                key: x.norm,
                label: x.display,
                value: x.n,
                sub: `→ ${x.matched.slice(0, 2).join(', ')}${x.matched.length > 2 ? ` +${x.matched.length - 2}` : ''}`,
              }))}
              format={(n) => `${n} arama`}
              empty="Henüz arama yok"
            />
          </div>
          <div>
            <h3 className="mb-1 font-semibold">💡 Aranıp bulunamayanlar</h3>
            <p className="mb-3 text-xs text-stone-500">Menüye eklenebilecek ürün fikirleri · 🙋 = “menüde görmek isterim” diyenler</p>
            <BarList
              rows={search.missing.slice(0, 8).map((x) => ({
                key: x.norm,
                label: x.display,
                value: x.n,
                sub: x.requests ? `🙋 ${x.requests} istek` : undefined,
              }))}
              format={(n) => `${n} arama`}
              empty="Bulunamayan arama yok 🎉"
            />
          </div>
        </div>
        <TableView
          headers={['Arama', 'Kaç kez', 'İstek', 'Menüde karşılığı']}
          rows={[...search.found, ...search.missing].map((x) => [x.display, x.n, x.requests, x.matched.join(', ') || '— yok'])}
        />
      </Card>

      {/* 4) Günlük ciro */}
      {r.days > 1 && (
        <Card className="mt-5">
          <h2 className="text-lg font-bold">Günlük ciro</h2>
          <p className="text-sm text-stone-600">
            Toplam {formatTL(revenue)} · günlük ortalama {formatTL(Math.round(revenue / Math.max(1, daily.filter((d) => d.n > 0).length)))} (sipariş alınan günler)
          </p>
          <div className="mt-4">
            <ColumnChart
              ariaLabel="Günlere göre ciro"
              data={daily.map((d) => ({
                label: d.date.toLocaleDateString('tr-TR', { day: 'numeric' }),
                title: d.date.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' }),
                value: Math.round(d.revenue),
              }))}
              format={(n) => formatTL(n)}
              labelEvery={r.days > 14 ? 3 : 1}
            />
          </div>
          <TableView
            headers={['Gün', 'Sipariş', 'Ciro']}
            rows={daily.map((d) => [d.date.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' }), d.n, formatTL(d.revenue)])}
          />
        </Card>
      )}
    </>
  )
}

function exportCsv(orders: Order[], preset: Preset) {
  const esc = (v: string | number) => {
    const s = String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const header = ['Tarih', 'Saat', 'Sipariş No', 'Öğrenci', 'Teslim', 'Ürünler', 'Tutar (TL)', 'Ödeme', 'Durum']
  const rows = [...orders]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((o) => {
      const d = new Date(o.createdAt)
      return [
        d.toLocaleDateString('tr-TR'),
        d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        orderNo(o.number),
        o.userName,
        o.slotName,
        o.items.map((i) => `${i.qty}x ${i.name}${i.options.length ? ` (${i.options.map((x) => x.choiceName).join(', ')})` : ''}`).join(', '),
        o.total.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
        PAYMENT_LABEL[o.paymentMethod],
        STATUS_LABEL[o.status],
      ]
    })
  // Türkçe Excel ";" ayırıcı ve UTF-8 BOM bekler
  const csv = '﻿' + [header, ...rows].map((r) => r.map(esc).join(';')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `kantin-siparisler-${preset === 'today' ? 'bugun' : `son-${preset}-gun`}-${localDate()}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
