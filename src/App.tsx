import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { Layout, NAV_ITEMS, type NavPage } from './components/Layout.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { PosBillingPage } from './pages/PosBillingPage.tsx';
import { ProductsPage } from './pages/ProductsPage.tsx';
import { CategoriesPage } from './pages/CategoriesPage.tsx';
import { SuppliersPage } from './pages/SuppliersPage.tsx';
import { CustomersPage } from './pages/CustomersPage.tsx';
import { InventoryPage } from './pages/InventoryPage.tsx';
import { PurchasesPage } from './pages/PurchasesPage.tsx';
import { SalesInvoicesPage } from './pages/SalesInvoicesPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { UsersPage } from './pages/UsersPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';

function AppShell() {
  const { user, loading } = useAuth();
  const [activePage, setActivePage] = useState<NavPage>('dashboard');

  useEffect(() => {
    if (!user) {
      setActivePage('dashboard');
      return;
    }
    const allowed = NAV_ITEMS.filter((i) => i.roles.includes(user.role)).map(
      (i) => i.id
    );
    if (!allowed.includes(activePage)) {
      setActivePage('dashboard');
    }
  }, [user, activePage]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Initializing SmartStock...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActivePage} />;
      case 'pos':
        return <PosBillingPage />;
      case 'products':
        return <ProductsPage />;
      case 'categories':
        return <CategoriesPage />;
      case 'suppliers':
        return <SuppliersPage />;
      case 'customers':
        return <CustomersPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'purchases':
        return <PurchasesPage />;
      case 'sales':
        return <SalesInvoicesPage />;
      case 'reports':
        return <ReportsPage />;
      case 'users':
        return <UsersPage />;
      case 'profile':
        return <ProfilePage />;
      default:
        return <DashboardPage onNavigate={setActivePage} />;
    }
  };

  return (
    <Layout activePage={activePage} onNavigate={setActivePage}>
      {renderPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ToastProvider>
  );
}
