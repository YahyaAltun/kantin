import { useState } from 'react'
import { Button, Card, ErrorBox, Field, Icon, Loading, Toggle, inputClass } from '../../components/ui'
import { useSettings } from '../../hooks/data'
import { backend, errorMessage } from '../../lib/backend'
import { uid } from '../../lib/format'
import type { Settings, Slot } from '../../lib/types'
import { useToast } from '../../state/toast'

export function SettingsPage() {
  const settings = useSettings()
  if (settings.loading && !settings.data) return <Loading />
  if (settings.error) return <ErrorBox text={settings.error} onRetry={settings.reload} />
  return <SettingsForm key={JSON.stringify(settings.data)} initial={settings.data!} />
}

function SettingsForm({ initial }: { initial: Settings }) {
  const toast = useToast()
  const [s, setS] = useState<Settings>(() => ({ ...initial, slots: [...initial.slots].sort((a, b) => a.sort - b.sort) }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = JSON.stringify(s) !== JSON.stringify({ ...initial, slots: [...initial.slots].sort((a, b) => a.sort - b.sort) })

  const setSlot = (i: number, patch: Partial<Slot>) => setS({ ...s, slots: s.slots.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= s.slots.length) return
    const arr = [...s.slots]
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
    setS({ ...s, slots: arr })
  }

  const save = async () => {
    setError(null)
    if (!s.canteenName.trim()) return setError('Kantin adı boş olamaz.')
    if (s.slots.some((x) => !x.name.trim())) return setError('Her teslim zamanının bir adı olmalı.')
    if (s.slots.some((x) => !Number.isInteger(x.capacity) || x.capacity < 1)) return setError('Kapasite en az 1 olmalı.')
    setBusy(true)
    try {
      await backend.saveSettings({
        ...s,
        canteenName: s.canteenName.trim(),
        slots: s.slots.map((x, i) => ({ ...x, name: x.name.trim(), time: x.time || null, sort: i + 1 })),
      })
      toast('Ayarlar kaydedildi', 'success')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl pb-28">
      <h1 className="text-2xl font-extrabold">Ayarlar</h1>

      <Card className="mt-4 space-y-4">
        <Field label="Kantin adı" hint="Menünün en üstünde görünür">
          <input className={inputClass} value={s.canteenName} onChange={(e) => setS({ ...s, canteenName: e.target.value })} />
        </Field>
        <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3.5 py-3">
          <div>
            <p className="font-semibold">Sipariş alımı</p>
            <p className="text-xs text-stone-500">Kapatınca öğrenciler sipariş veremez (yoğunlukta veya kapanışta)</p>
          </div>
          <Toggle checked={s.acceptingOrders} onChange={(v) => setS({ ...s, acceptingOrders: v })} label="Sipariş alımı" />
        </div>
        <Field label="Sipariş kapalıyken gösterilecek mesaj">
          <input className={inputClass} value={s.closedMessage} onChange={(e) => setS({ ...s, closedMessage: e.target.value })} />
        </Field>
      </Card>

      <Card className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Teslim zamanları (teneffüsler)</h2>
            <p className="text-xs text-stone-500">Öğrenci siparişi hangi teneffüste alacağını seçer. Kapasite dolunca o teneffüs kapanır.</p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setS({ ...s, slots: [...s.slots, { id: uid(), name: `${s.slots.length + 1}. Teneffüs`, time: null, capacity: 40, active: true, sort: s.slots.length + 1 }] })}
          >
            + Ekle
          </Button>
        </div>
        <div className="mt-4 space-y-3">
          {s.slots.map((slot, i) => (
            <div key={slot.id} className={`rounded-xl p-3 ring-1 ring-stone-200 ${slot.active ? '' : 'bg-stone-50 opacity-70'}`}>
              <div className="flex items-center gap-2">
                <div className="flex flex-col text-xs text-stone-400">
                  <button onClick={() => move(i, -1)} aria-label="Yukarı">▲</button>
                  <button onClick={() => move(i, 1)} aria-label="Aşağı">▼</button>
                </div>
                <input className={inputClass} value={slot.name} onChange={(e) => setSlot(i, { name: e.target.value })} placeholder="Örn: 1. Teneffüs" />
                <Toggle checked={slot.active} onChange={(v) => setSlot(i, { active: v })} label={`${slot.name} aktif`} />
                <button
                  className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                  onClick={() => confirm(`"${slot.name}" silinsin mi?`) && setS({ ...s, slots: s.slots.filter((_, j) => j !== i) })}
                  aria-label="Sil"
                >
                  {Icon.trash()}
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-3 pl-6">
                <Field label="Sipariş son saati" hint="Boşsa gün boyu açık">
                  <input type="time" className={inputClass} value={slot.time ?? ''} onChange={(e) => setSlot(i, { time: e.target.value || null })} />
                </Field>
                <Field label="Kapasite" hint="En fazla sipariş sayısı">
                  <input
                    type="number"
                    min={1}
                    className={inputClass}
                    value={slot.capacity}
                    onChange={(e) => setSlot(i, { capacity: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                  />
                </Field>
              </div>
            </div>
          ))}
          {s.slots.length === 0 && <p className="text-sm text-rose-600">En az bir teslim zamanı olmalı, yoksa öğrenciler sipariş veremez.</p>}
        </div>
      </Card>

      {backend.mode === 'demo' && <DemoTools />}

      {error && <div className="mt-4"><ErrorBox text={error} /></div>}

      {dirty && (
        <div className="fixed inset-x-0 bottom-[68px] z-30 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur md:bottom-0 md:left-60">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <span className="text-sm text-stone-600">Kaydedilmemiş değişiklikler var</span>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setS({ ...initial, slots: [...initial.slots].sort((a, b) => a.sort - b.sort) })}>Vazgeç</Button>
              <Button onClick={save} loading={busy}>Kaydet</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function DemoTools() {
  const toast = useToast()
  const reset = async (withHistory: boolean) => {
    const msg = withHistory
      ? 'Tüm demo verisi (menü, siparişler, raporlar) başlangıç haline dönsün mü?'
      : 'Tüm siparişler ve rapor verisi silinsin, menü başlangıç haline dönsün mü? (Gerçek kullanımı denemek için temiz başlangıç)'
    if (!confirm(msg)) return
    await backend.resetDemo!(withHistory)
    toast('Demo verisi sıfırlandı', 'success')
  }
  return (
    <Card className="mt-4">
      <h2 className="font-bold">Deneme sürümü</h2>
      <p className="mt-1 text-sm text-stone-500">Veriler yalnızca bu cihazda saklanıyor. İstediğin zaman başa dönebilirsin.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => reset(true)}>Örnek verilere dön</Button>
        <Button size="sm" variant="secondary" onClick={() => reset(false)}>Boş başlat (örnek geçmiş olmadan)</Button>
      </div>
    </Card>
  )
}
