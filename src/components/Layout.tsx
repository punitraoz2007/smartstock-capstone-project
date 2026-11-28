import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Tags,
  Truck,
  Users,
  Boxes,
  ClipboardList,
  Receipt,
  BarChart3,
  UserCog,
  UserCircle,
  LogOut,
  Menu,
  X,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { UserRole } from '../types/index.ts';

export type NavPage =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'categories'
  | 'suppliers'
  | 'customers'
  | 'inventory'
  | 'purchases'
  | 'sales'
  | 'reports'
  | 'users'
  | 'profile';

interface NavItem {
  id: NavPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['admin', 'manager', 'staff', 'customer'],
  },
  {
    id: 'pos',
    label: 'POS Billing',
    icon: ShoppingCart,
    roles: ['admin', 'manager', 'staff'],
  },
  {
    id: 'products',
    label: 'Products',
    icon: Package,
    roles: ['admin', 'manager', 'staff'],
  },
  {
    id: 'categories',
    label: 'Categories',
    icon: Tags,
    roles: ['admin', 'manager'],
  },
  {
    id: 'suppliers',
    label: 'Suppliers',
    icon: Truck,
    roles: ['admin', 'manager'],
  },
  {
    id: 'customers',
    label: 'Customers',
    icon: Users,
    roles: ['admin', 'manager', 'staff'],
  },
  {
    id: 'inventory',
    label: 'Inventory & Ledger',
    icon: Boxes,
    roles: ['admin', 'manager'],
  },
  {
    id: 'purchases',
    label: 'Purchases',
    icon: ClipboardList,
    roles: ['admin', 'manager'],
  },
  {
    id: 'sales',
    label: 'Sales & Invoices',
    icon: Receipt,
    roles: ['admin', 'manager', 'staff', 'customer'],
  },
  {
    id: 'reports',
    label: 'Reports & Analytics',
    icon: BarChart3,
    roles: ['admin', 'manager'],
  },
  {
    id: 'users',
    label: 'User Management',
    icon: UserCog,
    roles: ['admin'],
  },
  {
    id: 'profile',
    label: 'My Profile',
    icon: UserCircle,
    roles: ['admin', 'manager', 'staff', 'customer'],
  },
];

interface LayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  children: React.ReactNode;
}

export function Layout({ activePage, onNavigate, children }: LayoutProps) {
  const { user, businessName, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const currentItem = visibleItems.find((i) => i.id === activePage) || visibleItems[0];

  const handleSelectPage = (id: NavPage) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const roleLabel =
    user.role.charAt(0).toUpperCase() + user.role.slice(1);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-200 bg-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => handleSelectPage('dashboard')}
            className="text-left focus-visible:outline-none"
          >
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              SmartStock
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activePage;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                className={`w-full flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors text-left ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-900 truncate">{user.name}</div>
          <div className="mt-0.5 text-xs text-slate-500 truncate">
            {roleLabel} · {businessName}
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-6 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                SmartStock
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-display text-base font-semibold text-slate-900 truncate">
                {currentItem?.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {user.name} · {roleLabel}
            </span>
            {user.role !== 'customer' ? (
              <button
                type="button"
                onClick={() => handleSelectPage('pos')}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                New Bill
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectPage('sales')}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Receipt className="h-3.5 w-3.5" />
                My Invoices
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
