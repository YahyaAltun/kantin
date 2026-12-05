import { useState, type ReactNode } from 'react'

/**
 * Rapor grafikleri. Tek seri = tek renk (mavi), ince kolonlar, ince ızgara çizgileri,
 * yalnızca öne çıkan değere etiket; diğer değerler üzerine gelince/odaklanınca ve tablo görünümünde.
 */
export const VIZ = {
  series: '#257de0',
  seriesHover: '#519ced',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  // sıralı (az → çok) mavi rampa
  ramp: ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#1b64be', '#0e3d7e'],
  empty: '#f3f2f1',
}

function niceMax(v: number): number {
  if (v <= 0) return 1
  const exp = Math.pow(10, Math.floor(Math.log10(v)))
  const f = v / exp
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
  return nice * exp
}

const compact = (n: number) =>
  n >= 10000 ? new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 }).format(n) : n.toLocaleString('tr-TR')

export interface ColumnDatum {
  label: string // eksende görünen kısa etiket
  title: string // ipucunda görünen tam etiket
  value: number
}

export function ColumnChart({
  data,
  format = (n) => n.toLocaleString('tr-TR'),
  height = 180,
  labelEvery = 1,
  ariaLabel,
}: {
  data: ColumnDatum[]
  format?: (n: number) => string
  height?: number
  labelEvery?: number
  ariaLabel: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(0, ...data.map((d) => d.value))
  const top = niceMax(max)
  const ticks = [0, top / 2, top]
  const peak = data.findIndex((d) => d.value === max && max > 0)

  return (
    <div className="relative select-none" role="img" aria-label={ariaLabel}>
      <div className="flex">
        {/* y ekseni */}
        <div className="relative mr-2 w-10 shrink-0 text-right text-[11px] text-stone-500 tabular-nums" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - t / top) * 100}%` }}>
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1">
          <div className="relative" style={{ height }}>
            {ticks.map((t) => (
              <div
                key={t}
                className="absolute inset-x-0"
                style={{ top: `${(1 - t / top) * 100}%`, borderTop: `1px solid ${t === 0 ? VIZ.axis : VIZ.grid}` }}
              />
            ))}
            <div className="absolute inset-0 flex items-end">
              {data.map((d, i) => {
                const h = top ? (d.value / top) * 100 : 0
                const active = hover === i
                return (
                  <div
                    key={i}
                    className="relative flex h-full flex-1 cursor-default items-end justify-center outline-none"
                    tabIndex={0}
                    onPointerEnter={() => setHover(i)}
                    onPointerLeave={() => setHover((x) => (x === i ? null : x))}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover((x) => (x === i ? null : x))}
                    aria-label={`${d.title}: ${format(d.value)}`}
                  >
                    <div
                      className="w-[70%] max-w-6 rounded-t transition-colors"
                      style={{ height: `${h}%`, minHeight: d.value > 0 ? 2 : 0, background: active ? VIZ.seriesHover : VIZ.series }}
                    />
                    {i === peak && !active && (
                      <span className="absolute text-[11px] font-semibold whitespace-nowrap text-stone-800" style={{ bottom: `calc(${h}% + 4px)` }}>
                        {format(d.value)}
                      </span>
                    )}
                    {active && (
                      <div
                        className="pointer-events-none absolute z-10 rounded-lg bg-white px-2.5 py-1.5 text-center whitespace-nowrap shadow-lg ring-1 ring-black/10"
                        style={{ bottom: `calc(${h}% + 6px)` }}
                      >
                        <div className="text-sm font-bold text-stone-900">{format(d.value)}</div>
                        <div className="text-[11px] text-stone-500">{d.title}</div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
          {/* x ekseni */}
          <div className="mt-1.5 flex text-[11px] text-stone-500 tabular-nums">
            {data.map((d, i) => (
              <span key={i} className="flex-1 text-center">
                {i % labelEvery === 0 ? d.label : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export interface BarRow {
  key: string
  label: ReactNode
  value: number
  sub?: ReactNode
}

/** Sıralı yatay çubuklar: değer çubuğun ucunda */
export function BarList({ rows, format = (n) => n.toLocaleString('tr-TR'), empty }: { rows: BarRow[]; format?: (n: number) => string; empty?: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value))
  if (!rows.length) return <p className="py-6 text-center text-sm text-stone-500">{empty ?? 'Veri yok'}</p>
  return (
    <ol className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 shrink-0 truncate">
              <span className="mr-1.5 inline-block w-5 text-right text-stone-400 tabular-nums">{i + 1}.</span>
              <span className="font-medium text-stone-800">{r.label}</span>
            </span>
            {r.sub && <span className="min-w-0 truncate text-right text-xs text-stone-500">{r.sub}</span>}
          </div>
          <div className="mt-1 flex items-center gap-2 pl-6.5">
            <div className="h-2.5 rounded-r" style={{ width: `${max ? Math.max(1.5, (r.value / max) * 75) : 0}%`, background: VIZ.series }} />
            <span className="text-sm font-semibold whitespace-nowrap text-stone-900 tabular-nums">{format(r.value)}</span>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Gün × saat yoğunluk tablosu (az → çok, tek renk) */
export function Heatmap({
  rows,
  cols,
  values,
  format,
}: {
  rows: string[]
  cols: string[]
  values: number[][]
  format: (row: number, col: number, v: number) => string
}) {
  const [hover, setHover] = useState<[number, number] | null>(null)
  const max = Math.max(0, ...values.flat())
  const color = (v: number) => {
    if (v <= 0 || max === 0) return VIZ.empty
    const idx = Math.min(VIZ.ramp.length - 1, Math.floor((v / max) * VIZ.ramp.length - 1e-9))
    return VIZ.ramp[Math.max(0, idx)]
  }
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate" style={{ borderSpacing: 2 }}>
          <thead>
            <tr>
              <th />
              {cols.map((c, i) => (
                <th key={c} className="pb-1 text-[11px] font-normal text-stone-500 tabular-nums">
                  {i % 2 === 0 ? c : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={r}>
                <th className="pr-2 text-left text-xs font-medium whitespace-nowrap text-stone-600">{r}</th>
                {cols.map((c, ci) => {
                  const v = values[ri][ci]
                  const active = hover?.[0] === ri && hover?.[1] === ci
                  return (
                    <td
                      key={c}
                      tabIndex={0}
                      onPointerEnter={() => setHover([ri, ci])}
                      onPointerLeave={() => setHover(null)}
                      onFocus={() => setHover([ri, ci])}
                      onBlur={() => setHover(null)}
                      aria-label={format(ri, ci, v)}
                      className="relative h-7 min-w-6 rounded outline-none"
                      style={{ background: color(v), boxShadow: active ? '0 0 0 2px #191919' : undefined }}
                    >
                      {active && (
                        <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 rounded-lg bg-white px-2.5 py-1.5 text-center whitespace-nowrap shadow-lg ring-1 ring-black/10">
                          <div className="text-sm font-bold text-stone-900">{v.toLocaleString('tr-TR')} sipariş</div>
                          <div className="text-[11px] text-stone-500">
                            {r} · {c}
                          </div>
                        </div>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-stone-500">
        Az
        {[VIZ.empty, ...VIZ.ramp].map((c) => (
          <span key={c} className="h-3 w-4 rounded-sm" style={{ background: c }} />
        ))}
        Çok
      </div>
    </div>
  )
}

export function StatTile({ label, value, delta, deltaGood = true }: { label: string; value: string; delta?: number | null; deltaGood?: boolean }) {
  let deltaEl: ReactNode = null
  if (delta != null && Number.isFinite(delta)) {
    const up = delta >= 0
    const good = up === deltaGood
    deltaEl = (
      <span className={`text-xs font-semibold ${Math.abs(delta) < 0.5 ? 'text-stone-500' : good ? 'text-emerald-700' : 'text-rose-700'}`}>
        {up ? '▲' : '▼'} %{Math.abs(delta).toLocaleString('tr-TR', { maximumFractionDigits: 0 })}
        <span className="font-normal text-stone-500"> önceki döneme göre</span>
      </span>
    )
  }
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200/70">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-stone-900">{value}</p>
      {deltaEl && <p className="mt-1">{deltaEl}</p>}
    </div>
  )
}

/** Her grafiğin erişilebilir tablo karşılığı */
export function TableView({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-stone-500 select-none">Tablo olarak gör</summary>
      <div className="mt-2 max-h-72 overflow-auto rounded-xl ring-1 ring-stone-200">
        <table className="w-full text-left">
          <thead className="sticky top-0 bg-stone-50 text-xs text-stone-500">
            <tr>
              {headers.map((h) => (
                <th key={h} className="px-3 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-stone-100">
                {r.map((c, j) => (
                  <td key={j} className="px-3 py-1.5">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
