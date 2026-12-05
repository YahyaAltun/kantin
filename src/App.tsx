import type { ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AdminLayout } from './components/AdminLayout'
import { CustomerLayout } from './components/CustomerLayout'
import { Loading } from './components/ui'
import { MenuAdminPage } from './pages/admin/MenuAdminPage'
import { OrdersBoardPage } from './pages/admin/OrdersBoardPage'
import { ProductEditPage } from './pages/admin/ProductEditPage'
import { ReportsPage } from './pages/admin/ReportsPage'
import { SettingsPage } from './pages/admin/SettingsPage'
import { ForgotPage, LoginPage, NewPasswordPage, RegisterPage } from './pages/auth/AuthPages'
import { AccountPage } from './pages/customer/AccountPage'
import { CartPage } from './pages/customer/CartPage'
import { MenuPage } from './pages/customer/MenuPage'
import { OrderPage } from './pages/customer/OrderPage'
import { OrdersPage } from './pages/customer/OrdersPage'
import { PaymentPage } from './pages/customer/PaymentPage'
import { PrivacyPage } from './pages/PrivacyPage'
import { AuthProvider, useAuth } from './state/auth'
import { CartProvider } from './state/cart'
import { ToastProvider } from './state/toast'

function RequireAuth({ role, children }: { role?: 'admin'; children: ReactNode }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to={`/giris?next=${encodeURIComponent(loc.pathname)}`} replace />
  if (role === 'admin' && user.role !== 'admin') return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CartProvider>
          <HashRouter>
            <Routes>
              <Route element={<CustomerLayout />}>
                <Route index element={<MenuPage />} />
                <Route path="sepet" element={<CartPage />} />
                <Route path="odeme" element={<RequireAuth><PaymentPage /></RequireAuth>} />
                <Route path="siparis/:id" element={<RequireAuth><OrderPage /></RequireAuth>} />
                <Route path="siparislerim" element={<OrdersPage />} />
                <Route path="hesap" element={<AccountPage />} />
              </Route>

              <Route path="giris" element={<LoginPage />} />
              <Route path="kayit" element={<RegisterPage />} />
              <Route path="sifremi-unuttum" element={<ForgotPage />} />
              <Route path="yeni-sifre" element={<NewPasswordPage />} />
              <Route path="gizlilik" element={<PrivacyPage />} />

              <Route path="kantin" element={<RequireAuth role="admin"><AdminLayout /></RequireAuth>}>
                <Route index element={<OrdersBoardPage />} />
                <Route path="menu" element={<MenuAdminPage />} />
                <Route path="menu/urun/:id" element={<ProductEditPage />} />
                <Route path="raporlar" element={<ReportsPage />} />
                <Route path="ayarlar" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </HashRouter>
        </CartProvider>
      </AuthProvider>
    </ToastProvider>
  )
}
