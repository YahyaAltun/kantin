import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, EmptyState } from '../../components/ui'
import { backend } from '../../lib/backend'
import { canPromptInstall, isIOS, isStandalone, onInstallAvailabilityChange, promptInstall } from '../../lib/install'
import { askNotificationPermission, notificationPermission } from '../../lib/notify'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'

export function AccountPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [perm, setPerm] = useState(notificationPermission())
  const [canInstall, setCanInstall] = useState(canPromptInstall())

  useEffect(() => onInstallAvailabilityChange(() => setCanInstall(canPromptInstall())), [])

  return (
    <div className="px-4 pt-6 pb-6">
      <h1 className="text-2xl font-extrabold">Hesabım</h1>

      {!user ? (
        <EmptyState
          icon="👤"
          title="Giriş yapmadın"
          text="Sipariş vermek ve önceki siparişlerini görmek için giriş yap."
          action={
            <div className="flex gap-2">
              <Link to="/giris"><Button>Giriş yap</Button></Link>
              <Link to="/kayit"><Button variant="secondary">Kayıt ol</Button></Link>
            </div>
          }
        />
      ) : (
        <Card className="mt-4 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-xl font-bold text-brand-700">
            {user.name.charAt(0).toLocaleUpperCase('tr-TR')}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{user.name}</p>
            <p className="truncate text-sm text-stone-500">{user.email}</p>
          </div>
          {user.role === 'admin' && (
            <Link to="/kantin"><Button size="sm" variant="secondary">Kantin paneli</Button></Link>
          )}
        </Card>
      )}

      {!isStandalone() && (
        <Card className="mt-4">
          <div className="flex items-start gap-3">
            <span className="text-3xl">📲</span>
            <div className="flex-1">
              <p className="font-semibold">Ana ekrana ekle</p>
              <p className="text-sm text-stone-500">İndirme yok: site, telefonunda uygulama gibi tek dokunuşla açılır.</p>
              {canInstall ? (
                <Button size="sm" className="mt-3" onClick={async () => (await promptInstall()) && toast('Ana ekrana eklendi', 'success')}>
                  Ana ekrana ekle
                </Button>
              ) : isIOS() ? (
                <p className="mt-2 rounded-lg bg-stone-50 p-2.5 text-sm text-stone-700">
                  Safari'de alttaki <b>Paylaş</b> düğmesine (⬆️) dokun, sonra <b>Ana Ekrana Ekle</b>'yi seç.
                </p>
              ) : (
                <p className="mt-2 rounded-lg bg-stone-50 p-2.5 text-sm text-stone-700">
                  Tarayıcı menüsünden (⋮) <b>Ana ekrana ekle</b> veya <b>Uygulamayı yükle</b>'yi seç.
                </p>
              )}
            </div>
          </div>
        </Card>
      )}

      <Card className="mt-4">
        <div className="flex items-start gap-3">
          <span className="text-3xl">🔔</span>
          <div className="flex-1">
            <p className="font-semibold">Sipariş bildirimleri</p>
            <p className="text-sm text-stone-500">
              {perm === 'granted'
                ? 'Açık. Siparişin hazır olunca bildirim alacaksın.'
                : perm === 'denied'
                  ? 'Engellenmiş. Tarayıcı ayarlarından bu site için bildirimlere izin verebilirsin.'
                  : perm === 'unsupported'
                    ? isIOS()
                      ? "iPhone'da bildirim için önce siteyi ana ekrana eklemelisin."
                      : 'Bu tarayıcı bildirimleri desteklemiyor.'
                    : 'Siparişin hazır olunca haber verelim.'}
            </p>
            {perm === 'default' && (
              <Button size="sm" className="mt-3" onClick={async () => setPerm(await askNotificationPermission())}>
                Bildirimleri aç
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="mt-6 space-y-1 text-sm">
        <Link to="/gizlilik" className="block rounded-xl px-3 py-3 font-medium text-stone-700 hover:bg-white">
          🔒 Kişisel verilerin korunması (KVKK)
        </Link>
        {user && (
          <button
            onClick={() => backend.signOut()}
            className="block w-full rounded-xl px-3 py-3 text-left font-medium text-rose-600 hover:bg-white"
          >
            ↩️ Çıkış yap
          </button>
        )}
      </div>
    </div>
  )
}
