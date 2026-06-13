import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { EcommerceProvider } from './context/EcommerceContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { Unauthorized } from './pages/Unauthorized';
import { Dashboard } from './pages/Dashboard';
import { Products } from './pages/Products';
import { Categories } from './pages/Categories';
import { StockAdjustment } from './pages/StockAdjustment';
import { Purchases } from './pages/Purchases';
import { Sales } from './pages/Sales';
import { Suppliers } from './pages/Suppliers';
import { Customers } from './pages/Customers';
import { Reports } from './pages/Reports';
import { AuditLogs } from './pages/AuditLogs';
import { ShopCatalog } from './pages/ShopCatalog';
import { ShopLogin } from './pages/ShopLogin';
import { ShopRegister } from './pages/ShopRegister';
import { Loader2 } from 'lucide-react';

// Protected Route Wrapper Component
const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles?: string[] }> = ({ children, allowedRoles }) => {
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[var(--color-bg-primary)]">
        <Loader2 size={36} className="animate-spin text-[var(--color-brand-primary)]" />
        <p className="text-xs text-[var(--color-text-secondary)] mt-4 font-medium">Restoring secure session...</p>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Layout>{children}</Layout>;
};

function App() {
  return (
    <AuthProvider>
      <EcommerceProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/unauthorized" element={<Unauthorized />} />

            {/* Customer Store / Shop Routes */}
            <Route path="/shop/login" element={<ShopLogin />} />
            <Route path="/shop/register" element={<ShopRegister />} />
            <Route 
              path="/shop" 
              element={
                <Layout isShop={true}>
                  <ShopCatalog />
                </Layout>
              } 
            />

            {/* Protected Main Routes */}
            <Route 
              path="/" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
                  <Dashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/products" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
                  <Products />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/categories" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager']}>
                  <Categories />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/stock" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
                  <StockAdjustment />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/purchases" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager']}>
                  <Purchases />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/sales" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
                  <Sales />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/suppliers" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager']}>
                  <Suppliers />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/customers" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager', 'Staff']}>
                  <Customers />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/reports" 
              element={
                <ProtectedRoute allowedRoles={['Admin', 'Manager']}>
                  <Reports />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/audit-logs" 
              element={
                <ProtectedRoute allowedRoles={['Admin']}>
                  <AuditLogs />
                </ProtectedRoute>
              } 
            />

            {/* Catch-all Redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </EcommerceProvider>
    </AuthProvider>
  );
}

export default App;
