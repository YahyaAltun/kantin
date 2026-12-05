import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, ErrorBox, Field, Icon, inputClass } from '../../components/ui'
import { useSettings } from '../../hooks/data'
import { backend, errorMessage } from '../../lib/backend'
import type { Role, User } from '../../lib/types'
import { useAuth } from '../../state/auth'

function useAfterLogin() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  return (u: User) => {
    const next = params.get('next')
    if (u.role === 'admin') navigate(next?.startsWith('/kantin') ? next : '/kantin', { replace: true })
    else navigate(next && !next.startsWith('/kantin') ? next : '/', { replace: true })
  }
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const settings = useSettings()
  return (
    <div className="mx-auto min-h-dvh max-w-md px-5 pt-6 pb-10">
      <Link to="/" className="-ml-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-stone-600">
        {Icon.back()} Menü
      </Link>
      <div className="mt-6 mb-6 text-center">
        <img src="./icon-192.png" alt="" className="mx-auto h-16 w-16 rounded-2xl shadow-md" />
        <p className="mt-3 text-sm font-semibold text-brand-700">{settings.data?.canteenName ?? 'Kantin'}</p>
        <h1 className="mt-1 text-2xl font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

export function LoginPage() {
  const { user } = useAuth()
  const after = useAfterLogin()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (user && !busy) return <Navigate to={user.role === 'admin' ? '/kantin' : '/'} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy('form')
    try {
      after(await backend.signIn(email, password))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(null)
    }
  }

  const demo = async (role: Role) => {
    setBusy(role)
    try {
      after(await backend.demoSignIn!(role))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(null)
    }
  }

  return (
    <AuthShell title="Giriş yap" subtitle="Sıra beklemeden sipariş ver">
      {backend.mode === 'demo' && backend.demoSignIn && (
        <div className="mb-6 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
          <p className="mb-3 text-center text-sm font-semibold text-stone-700">Deneme sürümü: şu hesapla dene</p>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={() => demo('customer')} loading={busy === 'customer'}>
              🎓 Öğrenci
            </Button>
            <Button variant="secondary" onClick={() => demo('admin')} loading={busy === 'admin'}>
              🏪 Kantin
            </Button>
          </div>
        </div>
      )}
      <form onSubmit={submit} className="space-y-4">
        <Field label="E-posta">
          <input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Şifre">
          <input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <ErrorBox text={error} />}
        <Button type="submit" size="lg" className="w-full" loading={busy === 'form'}>
          Giriş yap
        </Button>
      </form>
      <div className="mt-5 flex justify-between text-sm">
        <Link to="/sifremi-unuttum" className="font-medium text-stone-600">
          Şifremi unuttum
        </Link>
        <Link to={`/kayit${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`} className="font-semibold text-brand-700">
          Hesap oluştur
        </Link>
      </div>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { user } = useAuth()
  const after = useAfterLogin()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (user && !busy) return <Navigate to="/" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (name.trim().length < 2) return setError('Adını yaz.')
    if (password.length < 6) return setError('Şifre en az 6 karakter olmalı.')
    if (!consent) return setError('Devam etmek için aydınlatma metnini onaylamalısın.')
    setBusy(true)
    try {
      after(await backend.signUp(name, email, password))
    } catch (err) {
      const msg = errorMessage(err)
      if (msg.startsWith('CONFIRM:')) setInfo(msg.slice(8))
      else setError(msg)
      setBusy(false)
    }
  }

  if (info) {
    return (
      <AuthShell title="E-postanı kontrol et">
        <p className="rounded-2xl bg-white p-4 text-center text-sm text-stone-700 ring-1 ring-stone-200">{info}</p>
        <Link to="/giris" className="mt-4 block">
          <Button className="w-full">Giriş sayfasına git</Button>
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Hesap oluştur" subtitle="Bir dakikada kayıt ol">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Ad Soyad" hint="Siparişin hazır olduğunda kantin bu isimle seslenebilir.">
          <input className={inputClass} autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="E-posta">
          <input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Şifre" hint="En az 6 karakter">
          <input className={inputClass} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <label className="flex items-start gap-3 text-sm text-stone-700">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 accent-brand-600" />
          <span>
            <Link to="/gizlilik" className="font-semibold text-brand-700 underline" target="_blank">
              Aydınlatma metnini
            </Link>{' '}
            okudum.
          </span>
        </label>
        {error && <ErrorBox text={error} />}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Kayıt ol
        </Button>
      </form>
      <p className="mt-5 text-center text-sm">
        Hesabın var mı?{' '}
        <Link to="/giris" className="font-semibold text-brand-700">
          Giriş yap
        </Link>
      </p>
    </AuthShell>
  )
}

export function ForgotPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await backend.resetPassword(email)
      setDone(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Şifremi unuttum" subtitle="E-postana sıfırlama bağlantısı gönderelim">
      {done ? (
        <p className="rounded-2xl bg-emerald-50 p-4 text-center text-sm text-emerald-800 ring-1 ring-emerald-200">
          Bu e-postayla bir hesap varsa sıfırlama bağlantısı gönderildi. Gelen kutunu (ve gereksiz klasörünü) kontrol et.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-posta">
            <input className={inputClass} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {error && <ErrorBox text={error} />}
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Bağlantı gönder
          </Button>
        </form>
      )}
    </AuthShell>
  )
}

/** Supabase'den gelen şifre sıfırlama bağlantısı buraya düşer */
export function NewPasswordPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const supportsUpdate = !!backend.updatePassword

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 6) return setError('Şifre en az 6 karakter olmalı.')
    setBusy(true)
    try {
      await backend.updatePassword!(password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Yeni şifre belirle">
      {!supportsUpdate ? (
        <ErrorBox text="Bu işlem deneme sürümünde kullanılamaz." />
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Yeni şifre" hint="En az 6 karakter">
            <input className={inputClass} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <ErrorBox text={error} />}
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Şifreyi kaydet
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
