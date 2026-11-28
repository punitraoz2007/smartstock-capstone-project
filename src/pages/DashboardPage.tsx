import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { ArrowRight } from 'lucide-react';
import { apiRequest } from '../api/client.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency, formatDate } from '../utils/format.ts';
import type { Invoice, Product, Sale } from '../types/index.ts';
import type { NavPage } from '../components/Layout.tsx';
import { InvoiceModal } from '../components/InvoiceModal.tsx';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

interface DashboardResponse {
  success: boolean;
  role: string;
  metrics: {
    todayRevenue?: number;
    todayOrders?: number;
    totalRevenue?: number;
    totalOrders?: number;
    totalPurchases?: number;
    totalProducts?: number;
    lowStockCount?: number;
    customerCount?: number;
    supplierCount?: number;
    totalSpent?: number;
    totalInvoices?: number;
  };
  lowStockProducts?: Product[];
  recentSales?: Sale[];
  recentInvoices?: Invoice[];
  dailyTrend?: Array<{ _id: string; revenue: number; orders: number }>;
  categoryStats?: Array<{ name: string; stockValue: number; units: number }>;
}

interface DashboardPageProps {
  onNavigate: (page: NavPage) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<DashboardResponse>('/api/reports/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) showToast(err.message || 'Failed to load dashboard.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <div
              key={k}
              className="h-28 rounded-lg border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
        <div className="h-80 rounded-lg border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (!data || !user) return null;

  // Customer Dashboard
  if (user.role === 'customer') {
    const m = data.metrics;
    const invoices = data.recentInvoices || [];
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Total Orders</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {m.totalOrders || 0}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Total Spent</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(m.totalSpent || 0)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Available Invoices</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {m.totalInvoices || 0}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Invoices</h2>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {invoices.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No purchase invoices recorded for your account yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">Invoice Number</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Payment</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv._id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-mono text-xs font-medium text-slate-900">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                        {formatDate(inv.issuedAt)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 uppercase">
                        {inv.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                        {formatCurrency(inv.totalAmount)}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedInvoice(inv)}
                          className="text-xs font-medium text-teal-700 hover:underline"
                        >
                          View Invoice
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      </div>
    );
  }

  // Staff / Manager / Admin Dashboard
  const m = data.metrics;
  const trend = data.dailyTrend || [];
  const categories = data.categoryStats || [];

  const barData = {
    labels: trend.map((d) => formatDate(d._id)),
    datasets: [
      {
        label: 'Daily Sales Revenue (INR)',
        data: trend.map((d) => d.revenue),
        backgroundColor: '#0F766E',
        borderRadius: 4,
      },
    ],
  };

  const doughnutData = {
    labels: categories.map((c) => c.name),
    datasets: [
      {
        data: categories.map((c) => c.stockValue),
        backgroundColor: ['#0F766E', '#1E293B', '#0284C7', '#D97706', '#64748B'],
        borderWidth: 1,
        borderColor: '#ffffff',
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {user.role === 'staff' ? "Today's My Sales" : "Today's Revenue"}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(m.todayRevenue || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {m.todayOrders || 0} bill{m.todayOrders === 1 ? '' : 's'} processed today
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            {user.role === 'staff' ? 'Total My Sales' : 'Total Sales Revenue'}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(m.totalRevenue || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {m.totalOrders || 0} completed orders
          </p>
        </div>

        {user.role !== 'staff' ? (
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Total Purchases</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(m.totalPurchases || 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {m.supplierCount || 0} active suppliers
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Registered Customers</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {m.customerCount || 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Available in POS billing</p>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Inventory Health</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {m.totalProducts || 0} SKUs
          </p>
          <p
            className={`mt-1 text-xs font-medium tabular-nums ${
              (m.lowStockCount || 0) > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {(m.lowStockCount || 0) > 0
              ? `${m.lowStockCount} item(s) below minimum stock`
              : 'All stock levels nominal'}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                14-Day Sales Revenue Trend
              </h2>
              <p className="text-xs text-slate-500">
                Daily completed billing totals inclusive of GST
              </p>
            </div>
            {user.role !== 'staff' && (
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                Full Analytics <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="h-64">
            {trend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No sales recorded in the last 14 days.
              </div>
            ) : (
              <Bar
                data={barData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    y: {
                      beginAtZero: true,
                      grid: { color: '#F1F5F9' },
                    },
                    x: {
                      grid: { display: false },
                    },
                  },
                }}
              />
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Retail Stock Value by Category
          </h2>
          <p className="text-xs text-slate-500 mb-4">Current inventory distribution</p>
          <div className="h-64 flex items-center justify-center">
            {categories.length === 0 ? (
              <p className="text-sm text-slate-500">No inventory data available.</p>
            ) : (
              <Doughnut
                data={doughnutData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: { boxWidth: 10, font: { size: 11 } },
                    },
                  },
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Low Stock Alerts</h2>
            <button
              type="button"
              onClick={() =>
                onNavigate(user.role === 'staff' ? 'products' : 'inventory')
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              Manage Stock <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {!data.lowStockProducts || data.lowStockProducts.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              All products are above minimum stock levels.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-medium text-slate-500">
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 px-3 text-right">Stock</th>
                    <th className="py-2 pl-3 text-right">Min Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.lowStockProducts.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {p.sku}
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
                          p.quantity === 0 ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {p.quantity} {p.unit}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-slate-600 tabular-nums">
                        {p.minStockLevel} {p.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Sales</h2>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
            >
              All Sales <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {!data.recentSales || data.recentSales.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No sales recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-medium text-slate-500">
                    <th className="py-2 pr-3">Invoice</th>
                    <th className="py-2 px-3">Customer</th>
                    <th className="py-2 px-3">Method</th>
                    <th className="py-2 pl-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentSales.map((s) => (
                    <tr key={s._id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-medium text-slate-900">
                          {s.invoiceNumber}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {formatDate(s.saleDate)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{s.customerName}</td>
                      <td className="py-2.5 px-3 uppercase text-slate-600">
                        {s.paymentMethod}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(s.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
