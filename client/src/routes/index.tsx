import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import AppLayout from '../layouts/AppLayout';
import LoginPage from '../pages/LoginPage';
import DashboardPage from '../pages/DashboardPage';
import POSPage from '../pages/POSPage';
import ProductsPage from '../pages/ProductsPage';
import SalesHistoryPage from '../pages/SalesHistoryPage';
import InventoryPage from '../pages/InventoryPage';
import CustomersPage from '../pages/CustomersPage';

const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/login" element={<LoginPage />} />

    <Route element={<ProtectedRoute />}>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/pos" replace />} />
        <Route path="/pos" element={<POSPage />} />
        <Route path="/sales" element={<SalesHistoryPage />} />
        <Route path="/customers" element={<CustomersPage />} />

        {/* Admin-only routes */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN']} />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
        </Route>
      </Route>
    </Route>

    <Route path="*" element={<Navigate to="/pos" replace />} />
  </Routes>
);

export default AppRoutes;
