import { useState } from 'react'
import { backend } from '../lib/backend'
import { Sheet } from './ui'

export function DemoBanner() {
  const [open, setOpen] = useState(false)
  if (backend.mode !== 'demo') return null
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="pt-safe block w-full bg-stone-900 px-3 py-1.5 text-center text-xs font-medium text-stone-100"
      >
        Deneme sürümü · veriler bu cihazda saklanır · <span className="underline">bilgi</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Deneme sürümü hakkında">
        <div className="space-y-3 text-sm leading-relaxed text-stone-700">
          <p>
            Bu sürüm, sistemin nasıl çalışacağını göstermek içindir. Tüm veriler (menü, siparişler, raporlar){' '}
            <b>yalnızca bu cihazdaki tarayıcıda</b> saklanır.
          </p>
          <p>
            <b>Denemek için:</b> Bir sekmede “Kantin olarak dene”, diğer sekmede “Öğrenci olarak dene” ile giriş yap. Öğrencinin
            verdiği sipariş kantin ekranına anında düşer, kantin durumunu değiştirince öğrenci ekranı güncellenir.
          </p>
          <p>
            Ödeme adımı <b>deneme modundadır</b>: kart bilgisi istenmez, gerçek ödeme alınmaz.
          </p>
          <p>Raporlar ekranı, nasıl görüneceğini göstermek için son 3 haftanın örnek verileriyle doldurulmuştur.</p>
          <p className="text-stone-500">
            Canlı sürümde veriler ortak bir veritabanında tutulur ve tüm öğrencilerin siparişleri kantine ulaşır.
          </p>
        </div>
      </Sheet>
    </>
  )
}
