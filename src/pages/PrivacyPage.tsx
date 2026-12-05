import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/ui'
import { useSettings } from '../hooks/data'

/**
 * KVKK aydınlatma metni TASLAĞI. Yayına almadan önce işletme bilgileriyle doldurulmalı
 * ve bir hukukçuya kontrol ettirilmelidir.
 */
export function PrivacyPage() {
  const navigate = useNavigate()
  const settings = useSettings()
  const name = settings.data?.canteenName ?? 'Kantin'
  return (
    <div className="mx-auto max-w-2xl px-5 pt-4 pb-12">
      <button onClick={() => navigate(-1)} className="-ml-2 flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-stone-600">
        {Icon.back()} Geri
      </button>
      <h1 className="mt-3 text-2xl font-extrabold">Kişisel Verilerin Korunması Aydınlatma Metni</h1>
      <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-stone-700">
        <p>
          Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında, <b>{name}</b> sipariş sistemini kullanırken işlenen kişisel
          verileriniz hakkında sizi bilgilendirmek için hazırlanmıştır.
        </p>
        <h2 className="text-lg font-bold text-stone-900">Hangi verileri topluyoruz?</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Ad soyad ve e-posta adresi (hesap oluşturmak için)</li>
          <li>Sipariş bilgileri: ürünler, tutar, teslim zamanı, ödeme yöntemi, sipariş saati</li>
          <li>Menüde yapılan aramalar (menüyü geliştirmek için, kimliğinizle eşleştirilmeden raporlanır)</li>
        </ul>
        <p>Kart bilgileriniz bu sistemde saklanmaz; ödemeler lisanslı ödeme kuruluşu aracılığıyla alınır.</p>
        <h2 className="text-lg font-bold text-stone-900">Neden işliyoruz?</h2>
        <p>
          Siparişinizi almak, hazırlamak ve size teslim etmek; önceki siparişlerinizi gösterebilmek; kantinin yoğun saatlerini ve talep
          gören ürünleri belirleyerek hizmeti iyileştirmek için.
        </p>
        <h2 className="text-lg font-bold text-stone-900">Haklarınız</h2>
        <p>
          KVKK'nın 11. maddesi uyarınca verilerinize erişme, düzeltilmesini veya silinmesini isteme haklarına sahipsiniz. Talepleriniz için
          kantin işletmesiyle iletişime geçebilirsiniz.
        </p>
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
          Taslak metindir: canlıya almadan önce veri sorumlusu (işletme) unvanı, adresi ve iletişim bilgileri eklenmeli ve hukuki kontrolden
          geçirilmelidir.
        </p>
      </div>
    </div>
  )
}
