# Kampüs Kantin · Sıra beklemeden sipariş

Öğrencilerin dersin bitimine doğru telefondan sipariş verip teneffüste hazır aldığı, mobil uyumlu bir web uygulaması.
İndirme gerektirmez; istenirse telefonda **ana ekrana eklenip** uygulama gibi açılır.

## Özellikler

**Öğrenci**
- Kategorili menü ve arama (Türkçe karakter duyarsız: "pogaca" → Poğaça)
- Ürün seçenekleri (şeker, ekstra malzeme vb.) ve sepet
- Teslim alınacak teneffüsü seçme (kapasite dolunca kapanır)
- Ödeme: kartla (şimdilik **deneme modu**) veya teslimde
- Sipariş numarası + 4 haneli **teslim kodu**, canlı durum takibi (Alındı → Hazırlanıyor → Hazır → Teslim edildi)
- "Siparişin hazır" bildirimi, titreşim ve ses
- Önceki siparişlerim ve **tekrar sipariş ver**
- Hazırlanmaya başlamadan iptal
- Menüde olmayan bir şey aranınca **"Bunu menüde görmek isterim"**

**Kantin paneli**
- Canlı sipariş ekranı (yeni siparişte ses), teneffüse göre filtre, sipariş no/kod ile arama
- Teslimde kod doğrulama, "teslimde tahsil et" uyarısı
- Menü: ürün/kategori ekle-düzenle-sil, fotoğraf, seçenekler, **tek dokunuşla fiyat değiştirme**, **tükendi** işareti
- Sipariş alımını aç/kapat, teneffüsleri (ad, son saat, kapasite) düzenleme
- **Raporlar:** en yoğun saatler (grafik + gün×saat ısı haritası), en çok satan ürünler, en çok aranan ürünler,
  **aranıp bulunamayanlar** (menüye eklenebilecekler), günlük ciro, Excel'e (CSV) aktarma

## İki çalışma modu

| Mod | Ne zaman | Veriler |
|---|---|---|
| **Deneme sürümü** | Supabase ayarları girilmemişse (varsayılan) | Sadece o cihazın tarayıcısında. Kantin ve öğrenci aynı cihazda iki sekmede denenebilir. Raporlar örnek verilerle dolu gelir. |
| **Canlı** | `VITE_SUPABASE_URL` ve `VITE_SUPABASE_KEY` girilince | Ortak veritabanı (Supabase). Tüm öğrencilerin siparişleri kantine ulaşır. |

Deneme sürümünde giriş ekranındaki **"🎓 Öğrenci"** ve **"🏪 Kantin"** düğmeleriyle şifresiz girilir.
Bir sekmede kantin, diğerinde öğrenci açılırsa sipariş akışı canlı görülür.

## Bilgisayarda çalıştırma

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # yayın dosyalarını dist/ klasörüne üretir
```

## GitHub'a yükleme ve yayınlama (GitHub Pages)

1. GitHub'da yeni bir repo aç (ör. `kantin`). Ücretsiz hesapta Pages için repo **Public** olmalı.
   Kodda gizli bilgi yoktur; güvenlik veritabanı kurallarıyla sağlanır.
2. Bu klasörü repoya gönder:
   ```bash
   git init
   git add .
   git commit -m "Kampüs Kantin ilk sürüm"
   git branch -M main
   git remote add origin https://github.com/KULLANICI_ADIN/kantin.git
   git push -u origin main
   ```
3. Repoda **Settings → Pages → Build and deployment → Source: GitHub Actions** seç.
4. **Actions** sekmesinde "Yayınla (GitHub Pages)" iş akışı çalışır; birkaç dakika sonra site
   `https://KULLANICI_ADIN.github.io/kantin/` adresinde açılır. Bu linki kantinciye gönderebilirsin.

Bundan sonra `main` dalına yapılan her `git push` siteyi otomatik günceller.

## Canlıya alma (Supabase) — deneme bittikten sonra

1. [supabase.com](https://supabase.com) üzerinde ücretsiz hesap ve yeni proje aç (bölge olarak Avrupa, ör. Frankfurt).
2. **SQL Editor → New query**: `supabase/schema.sql` dosyasının tamamını yapıştır → **Run**.
3. (İsteğe bağlı) Aynı şekilde `supabase/seed.sql` ile örnek menüyü yükle.
4. **Authentication → URL Configuration**: *Site URL* ve *Redirect URLs* alanlarına GitHub Pages adresini yaz
   (ör. `https://KULLANICI_ADIN.github.io/kantin/`). Şifre sıfırlama bağlantıları buraya döner.
5. **Authentication → Sign In / Providers → Email**: Deneme döneminde **"Confirm email"** seçeneğini kapatman önerilir.
   Supabase'in hazır e-posta servisi saatte çok az e-posta gönderebilir; çok sayıda öğrenci kayıt olacaksa
   kendi SMTP ayarını (Authentication → Emails → SMTP) girmen gerekir.
6. **Project Settings → API Keys** bölümünden *Project URL* ve *publishable* (veya *anon*) anahtarını al.
   GitHub reposunda **Settings → Secrets and variables → Actions → Variables** sekmesine iki değişken ekle:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_KEY` = publishable/anon anahtar *(service_role anahtarını ASLA kullanma)*
7. **Actions → Yayınla (GitHub Pages) → Run workflow** ile siteyi yeniden yayınla. Artık site canlı veritabanını kullanır.
8. **Kantin hesabı:** Kantinci siteden normal şekilde kayıt olsun. Sonra Supabase **SQL Editor**'de:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'kantinin-eposta-adresi@ornek.com');
   ```
   Kantinci çıkış yapıp tekrar girince doğrudan kantin paneli açılır.

Bilgisayarda canlı veritabanıyla denemek için `.env.example` dosyasını `.env.local` adıyla kopyalayıp doldur.

## Bilinmesi gerekenler

- **Ödeme deneme modundadır.** Kart bilgisi istenmez, gerçek para alınmaz. Gerçek ödeme için kantinin
  iyzico / PayTR gibi bir sağlayıcıda üye işyeri hesabı olmalı. Ödeme onayı sunucu tarafında doğrulanmalı;
  bu, bir sonraki aşamada Supabase Edge Function ile eklenebilir.
- **Bildirimler** site açıkken veya arka planda bir sekmede açıkken çalışır. Telefon tamamen kapalıyken gelen
  bildirim (web push) sunucu tarafı gerektirir. iPhone'da bildirim için site önce ana ekrana eklenmelidir.
- Supabase ücretsiz projeleri uzun süre (yaklaşık 1 hafta) hiç kullanılmazsa duraklatılabilir; panelden tekrar açılır.
- `src/pages/PrivacyPage.tsx` içindeki KVKK aydınlatma metni **taslaktır**. İşletme bilgileriyle doldurulup
  hukuki kontrolden geçirilmelidir.
- Saatler ve "bugün" hesabı Türkiye saatine (Europe/Istanbul) göredir.

## Proje yapısı

```
src/
  lib/backend/demo.ts       deneme sürümü (tarayıcıda veri)
  lib/backend/supabase.ts   canlı veritabanı bağlantısı
  lib/backend/demoSeed.ts   örnek menü ve rapor verisi
  pages/customer/           öğrenci ekranları
  pages/admin/              kantin paneli ve raporlar
  components/               ortak arayüz parçaları ve grafikler
supabase/schema.sql         veritabanı, güvenlik kuralları, sipariş fonksiyonları
supabase/seed.sql           örnek menü
.github/workflows/deploy.yml  GitHub Pages otomatik yayın
```
