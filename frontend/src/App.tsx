import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BusGoProvider } from './context/BusGoContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { SeatSelectionPage } from './pages/SeatSelectionPage';
import { PassengerDetailsPage } from './pages/PassengerDetailsPage';
import { PaymentPage } from './pages/PaymentPage';
import { BookingConfirmationPage } from './pages/BookingConfirmationPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminBusesPage } from './pages/admin/AdminBusesPage';
import { AdminRoutesPage } from './pages/admin/AdminRoutesPage';
import { AdminSchedulesPage } from './pages/admin/AdminSchedulesPage';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminPassengersPage } from './pages/admin/AdminPassengersPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminRefundsPage } from './pages/admin/AdminRefundsPage';
import { AdminWaitingListPage } from './pages/admin/AdminWaitingListPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export default function App() {
  return (
    <BusGoProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-white text-slate-900">
          <Navbar />
          <main className="flex-1">
            <Routes>
              {/* Customer Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<SearchResultsPage />} />
              <Route path="/seats/:scheduleId" element={<SeatSelectionPage />} />
              <Route path="/passenger-details" element={<PassengerDetailsPage />} />
              <Route path="/payment" element={<PaymentPage />} />
              <Route path="/confirmation/:pnr" element={<BookingConfirmationPage />} />
              <Route path="/my-bookings" element={<MyBookingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />

              {/* Admin Dashboard Routes */}
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminOverviewPage />} />
                <Route path="buses" element={<AdminBusesPage />} />
                <Route path="routes" element={<AdminRoutesPage />} />
                <Route path="schedules" element={<AdminSchedulesPage />} />
                <Route path="bookings" element={<AdminBookingsPage />} />
                <Route path="passengers" element={<AdminPassengersPage />} />
                <Route path="payments" element={<AdminPaymentsPage />} />
                <Route path="refunds" element={<AdminRefundsPage />} />
                <Route path="waiting-list" element={<AdminWaitingListPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
          <ToastContainer />
        </div>
      </BrowserRouter>
    </BusGoProvider>
  );
}
