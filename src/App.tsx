import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import { Spinner } from './components/ui';

const Home = lazy(() => import('./pages/Home'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const NewBooking = lazy(() => import('./pages/NewBooking'));
const AllBookings = lazy(() => import('./pages/AllBookings'));
const Parties = lazy(() => import('./pages/Parties'));
const Fleet = lazy(() => import('./pages/Fleet'));
const Payments = lazy(() => import('./pages/Payments'));
const Reports = lazy(() => import('./pages/Reports'));
const BackupRestore = lazy(() => import('./pages/BackupRestore'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const ReceiptPreview = lazy(() => import('./pages/ReceiptPreview'));
const PrintTest = lazy(() => import('./pages/PrintTest'));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        {/* Receipt preview & print test render standalone (no sidebar) so printing is clean */}
        <Route path="/receipt/:id" element={<ReceiptPreview />} />
        <Route path="/print-test" element={<PrintTest />} />

        <Route element={<Layout />}>
          {/* Home = the two primary actions (new ticket / search tickets) */}
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/bookings/new" element={<NewBooking />} />
          <Route path="/bookings" element={<AllBookings />} />
          <Route path="/bookings/:id/edit" element={<NewBooking />} />
          <Route path="/parties" element={<Parties />} />
          <Route path="/fleet" element={<Fleet />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/backup" element={<BackupRestore />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
