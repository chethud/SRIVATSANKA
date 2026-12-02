import type { ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { DashboardLayout } from './components/Layout';
import { GuestOnly } from './components/GuestOnly';
import { RequireAuth } from './components/RequireAuth';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import DashboardPage from './pages/DashboardPage';
import EnquiriesPage from './pages/EnquiriesPage';
import OrdersPage from './pages/OrdersPage';
import OrderDetailPage from './pages/OrderDetailPage';
import OrderCopyPage from './pages/OrderCopyPage';
import DishesPage from './pages/DishesPage';
import VendorsPage from './pages/VendorsPage';
import WorkersPage from './pages/WorkersPage';
import WorkerDetailPage from './pages/WorkerDetailPage';
import InvoicesPage from './pages/InvoicesPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SettingsPage from './pages/SettingsPage';
import BotTesterPage from './pages/BotTesterPage';
import PhotosPage from './pages/PhotosPage';
import MaintenanceControlPage from './pages/MaintenanceControlPage';
import BillingConvertedDataPage from './pages/BillingConvertedDataPage';
import { useAuth } from './context/AuthContext';

function AdminOnly({ children }: { children: ReactNode }) {
  const { isBilling } = useAuth();
  if (isBilling) return <Navigate to="/maintenance" replace />;
  return <>{children}</>;
}

function BillingOnly({ children }: { children: ReactNode }) {
  const { isBilling } = useAuth();
  if (!isBilling) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function BillingHome() {
  const { isBilling } = useAuth();
  if (isBilling) return <Navigate to="/maintenance" replace />;
  return <DashboardPage />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<DashboardLayout />}>
        <Route index element={<BillingHome />} />
        <Route
          path="maintenance"
          element={
            <BillingOnly>
              <MaintenanceControlPage />
            </BillingOnly>
          }
        />
        <Route
          path="converted-data"
          element={
            <BillingOnly>
              <BillingConvertedDataPage />
            </BillingOnly>
          }
        />
        <Route path="enquiries" element={<AdminOnly><EnquiriesPage /></AdminOnly>} />
        <Route path="orders" element={<AdminOnly><OrdersPage /></AdminOnly>} />
        <Route path="orders/:orderId" element={<AdminOnly><OrderDetailPage /></AdminOnly>} />
        <Route path="orders/:orderId/kitchen" element={<AdminOnly><OrderCopyPage copyType="kitchen" /></AdminOnly>} />
        <Route path="orders/:orderId/billing" element={<AdminOnly><OrderCopyPage copyType="billing" /></AdminOnly>} />
        <Route path="orders/:orderId/ours" element={<AdminOnly><OrderCopyPage copyType="ours" /></AdminOnly>} />
        <Route path="dishes" element={<AdminOnly><DishesPage /></AdminOnly>} />
        <Route path="vendors" element={<AdminOnly><VendorsPage /></AdminOnly>} />
        <Route path="workers" element={<AdminOnly><WorkersPage /></AdminOnly>} />
        <Route path="workers/:workerId" element={<AdminOnly><WorkerDetailPage /></AdminOnly>} />
        <Route path="invoices" element={<AdminOnly><InvoicesPage /></AdminOnly>} />
        <Route path="invoices/:uploadId" element={<AdminOnly><InvoicesPage /></AdminOnly>} />
        <Route path="expenses" element={<Navigate to="/invoices" replace />} />
        <Route path="analytics" element={<AdminOnly><AnalyticsPage /></AdminOnly>} />
        <Route path="bot-tester" element={<AdminOnly><BotTesterPage /></AdminOnly>} />
        <Route path="photos" element={<AdminOnly><PhotosPage /></AdminOnly>} />
        <Route path="settings" element={<AdminOnly><SettingsPage /></AdminOnly>} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
