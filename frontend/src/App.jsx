import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout.jsx';
import { AdminLayout } from '@/components/layout/AdminLayout.jsx';
import { RequireAuth, RequireRole } from '@/components/layout/Guards.jsx';
import { Spinner } from '@/components/ui/Feedback.jsx';
import { MANAGEMENT_ROLES } from '@/context/AuthContext.jsx';
import CatalogPage from '@/pages/CatalogPage.jsx';
import EventPage from '@/pages/EventPage.jsx';
import LoginPage from '@/pages/LoginPage.jsx';
import RegisterPage from '@/pages/RegisterPage.jsx';
import VerifyEmailPage from '@/pages/VerifyEmailPage.jsx';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from '@/pages/ResetPasswordPage.jsx';
import AccountPage from '@/pages/AccountPage.jsx';
import NotFoundPage from '@/pages/NotFoundPage.jsx';

// O painel de gestão só é descarregado por quem o utiliza.
const AdminHome = lazy(() => import('@/pages/admin/AdminHome.jsx'));
const AdminEvents = lazy(() => import('@/pages/admin/AdminEvents.jsx'));
const AdminEventDetail = lazy(() => import('@/pages/admin/AdminEventDetail.jsx'));
const AdminVenues = lazy(() => import('@/pages/admin/AdminVenues.jsx'));
const AdminVenueDetail = lazy(() => import('@/pages/admin/AdminVenueDetail.jsx'));
const AdminPromotions = lazy(() => import('@/pages/admin/AdminPromotions.jsx'));
const AdminUsers = lazy(() => import('@/pages/admin/AdminUsers.jsx'));
const AdminCompanies = lazy(() => import('@/pages/admin/AdminCompanies.jsx'));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage.jsx'));
const TicketsPage = lazy(() => import('@/pages/TicketsPage.jsx'));
const ScannerPage = lazy(() => import('@/pages/ScannerPage.jsx'));
const ReportsPage = lazy(() => import('@/pages/ReportsPage.jsx'));
const BoxOfficePage = lazy(() => import('@/pages/BoxOfficePage.jsx'));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<CatalogPage />} />
          <Route path="espetaculos/:id" element={<EventPage />} />
          <Route path="entrar" element={<LoginPage />} />
          <Route path="registar" element={<RegisterPage />} />
          <Route path="verificar-email" element={<VerifyEmailPage />} />
          <Route path="recuperar-palavra-passe" element={<ForgotPasswordPage />} />
          <Route path="redefinir-palavra-passe" element={<ResetPasswordPage />} />

          <Route element={<RequireAuth />}>
            <Route path="checkout/:eventId/:sessionId" element={<CheckoutPage />} />
            <Route path="conta" element={<AccountPage />} />
            <Route path="conta/bilhetes" element={<TicketsPage />} />
          </Route>

          <Route element={<RequireRole roles={['ADMIN', 'EVENT_MANAGER', 'VALIDATOR']} />}>
            <Route path="scanner" element={<ScannerPage />} />
          </Route>
          <Route element={<RequireRole roles={['ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE']} />}>
            <Route path="bilheteira" element={<BoxOfficePage />} />
          </Route>

          <Route element={<RequireRole roles={MANAGEMENT_ROLES} />}>
            <Route path="gestao" element={<AdminLayout />}>
              <Route index element={<AdminHome />} />
              <Route path="eventos" element={<AdminEvents />} />
              <Route path="eventos/:id" element={<AdminEventDetail />} />
              <Route path="locais" element={<AdminVenues />} />
              <Route path="locais/:id" element={<AdminVenueDetail />} />
              <Route path="promocoes" element={<AdminPromotions />} />
              <Route path="utilizadores" element={<AdminUsers />} />
              <Route path="relatorios" element={<ReportsPage />} />
              <Route element={<RequireRole roles={['ADMIN']} />}>
                <Route path="companhias" element={<AdminCompanies />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
