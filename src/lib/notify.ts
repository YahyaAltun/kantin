/**
 * "Siparişin hazır" bildirimi ve kantin için yeni sipariş sesi.
 * Not: Site açıkken veya arka planda bir sekmede açıkken çalışır.
 * Telefon tamamen kapalıyken gelen bildirim (web push) için sunucu tarafı gerekir (Supabase aşaması).
 */

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

export const notificationPermission = (): NotificationPermission | 'unsupported' =>
  notificationsSupported() ? Notification.permission : 'unsupported'

export async function askNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  return await Notification.requestPermission()
}

export async function showNotification(title: string, body: string, tag?: string) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) {
      await reg.showNotification(title, { body, tag, icon: './icon-192.png', badge: './icon-192.png' })
      return
    }
  } catch {
    /* servis çalışanı yoksa normal bildirim dene */
  }
  try {
    new Notification(title, { body, tag, icon: './icon-192.png' })
  } catch {
    /* bazı mobil tarayıcılar sadece servis çalışanıyla izin verir */
  }
}

export function vibrate(pattern: number | number[] = [200, 100, 200]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* desteklenmiyor */
  }
}

let ctx: AudioContext | null = null

/** Kısa "ding" sesi (dosya gerektirmez) */
export function playDing(times = 2) {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + i * 0.25
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(i % 2 ? 1175 : 880, t)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.25)
    }
  } catch {
    /* ses çalınamadı */
  }
}
