import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { Download } from 'lucide-react';
import { apiRequest } from '../api/client.ts';
import { useToast } from '../context/ToastContext.tsx';
import { exportRowsToCsv, formatCurrency, formatDate } from '../utils/format.ts';
import type { Product } from '../types/index.ts';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

interface AnalyticsResponse {
  success: boolean;
  summary: {
    dailySales: number;
    dailyOrders: number;
    monthlySales: number;
    monthlyOrders: number;
    totalRevenue: number;
    totalGstCollected: number;
    totalPurchases: number;
    purchaseOrdersCount: number;
    estimatedProfit: number;
    profitMarginPercent: number;
  };
  dailySeries: Array<{ _id: string; revenue: number; orders: number }>;
  monthlySeries: Array<{ _id: string; revenue: number; orders: number }>;
  monthlyPurchaseSeries: Array<{ _id: string; purchases: number }>;
  bestSellingProducts: Array<{
    _id: string;
    productName: string;
    sku: string;
    unitsSold: number;
    revenue: number;
    estimatedProfit: number;
  }>;
  lowStockProducts: Product[];
  paymentSplit: Array<{ _id: string; total: number; count: number }>;
}

export function ReportsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<AnalyticsResponse>('/api/reports/analytics')
      .then(setData)
      .catch((err) =>
        showToast(
          err instanceof Error ? err.message : 'Failed to load analytics.',
          'error'
        )
      )
      .finally(() => setLoading(false));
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

  if (!data) return null;

  const { summary } = data;

  const monthKeys = Array.from(
    new Set([
      ...data.monthlySeries.map((m) => m._id),
      ...data.monthlyPurchaseSeries.map((m) => m._id),
    ])
  ).sort();

  const salesByMonth = new Map(data.monthlySeries.map((m) => [m._id, m.revenue]));
  const purchasesByMonth = new Map(
    data.monthlyPurchaseSeries.map((m) => [m._id, m.purchases])
  );

  const handleExportReport = () => {
    exportRowsToCsv(
      `smartstock-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Metric', 'Value'],
      [
        ['Daily Sales', summary.dailySales.toFixed(2)],
        ['Monthly Sales', summary.monthlySales.toFixed(2)],
        ['Total Revenue', summary.totalRevenue.toFixed(2)],
        ['Total GST Collected', summary.totalGstCollected.toFixed(2)],
        ['Total Purchases', summary.totalPurchases.toFixed(2)],
        ['Estimated Gross Profit', summary.estimatedProfit.toFixed(2)],
        ['Gross Profit Margin %', `${summary.profitMarginPercent}%`],
      ]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Reports &amp; Financial Analytics
          </h2>
          <p className="text-xs text-slate-500">
            Daily &amp; monthly sales performance, purchase outlays, and profit estimates
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Export Summary CSV
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Daily Sales</p>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.dailySales)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.dailyOrders} order(s) today
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Monthly Sales</p>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.monthlySales)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.monthlyOrders} order(s) this month
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Revenue</p>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            GST: {formatCurrency(summary.totalGstCollected)}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Purchases</p>
          <p className="mt-1.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.totalPurchases)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.purchaseOrdersCount} purchase order(s)
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Estimated Profit</p>
          <p
            className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${
              summary.estimatedProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatCurrency(summary.estimatedProfit)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.profitMarginPercent}% net margin
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            Monthly Revenue vs. Purchases
          </h3>
          <p className="text-xs text-slate-500 mb-4">Last 6 months comparison</p>
          <div className="h-64">
            {monthKeys.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No monthly series data available.
              </div>
            ) : (
              <Bar
                data={{
                  labels: monthKeys,
                  datasets: [
                    {
                      label: 'Sales Revenue',
                      data: monthKeys.map((k) => salesByMonth.get(k) || 0),
                      backgroundColor: '#0F766E',
                      borderRadius: 4,
                    },
                    {
                      label: 'Purchases',
                      data: monthKeys.map((k) => purchasesByMonth.get(k) || 0),
                      backgroundColor: '#64748B',
                      borderRadius: 4,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    y: { beginAtZero: true, grid: { color: '#F1F5F9' } },
                    x: { grid: { display: false } },
                  },
                }}
              />
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-1">
            Payment Method Split
          </h3>
          <p className="text-xs text-slate-500 mb-4">Cash vs UPI collection share</p>
          <div className="h-64 flex items-center justify-center">
            {data.paymentSplit.length === 0 ? (
              <p className="text-sm text-slate-500">No payments recorded.</p>
            ) : (
              <Doughnut
                data={{
                  labels: data.paymentSplit.map((p) => p._id.toUpperCase()),
                  datasets: [
                    {
                      data: data.paymentSplit.map((p) => p.total),
                      backgroundColor: ['#0F766E', '#1E293B'],
                      borderWidth: 1,
                      borderColor: '#ffffff',
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: 'bottom' },
                  },
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* 30-Day Line Chart */}
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-1">
          30-Day Daily Sales Trajectory
        </h3>
        <p className="text-xs text-slate-500 mb-4">Daily revenue progression</p>
        <div className="h-60">
          {data.dailySeries.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              No sales in the last 30 days.
            </div>
          ) : (
            <Line
              data={{
                labels: data.dailySeries.map((d) => formatDate(d._id)),
                datasets: [
                  {
                    label: 'Daily Revenue (INR)',
                    data: data.dailySeries.map((d) => d.revenue),
                    borderColor: '#0F766E',
                    backgroundColor: 'rgba(15, 118, 110, 0.12)',
                    tension: 0.25,
                    pointRadius: 3,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: { beginAtZero: true, grid: { color: '#F1F5F9' } },
                  x: { grid: { display: false } },
                },
              }}
            />
          )}
        </div>
      </div>

      {/* Best Selling & Low Stock Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            Best-Selling Products
          </h3>
          {data.bestSellingProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No product sales data yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 px-3 text-right">Units Sold</th>
                    <th className="py-2 px-3 text-right">Revenue</th>
                    <th className="py-2 pl-3 text-right">Est. Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.bestSellingProducts.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900">
                          {item.productName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {item.sku}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {item.unitsSold}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                        {formatCurrency(item.revenue)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-emerald-700 tabular-nums">
                        {formatCurrency(item.estimatedProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            Low-Stock Reorder Report
          </h3>
          {data.lowStockProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              All products are adequately stocked.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 px-3">Supplier</th>
                    <th className="py-2 px-3 text-right">Stock</th>
                    <th className="py-2 pl-3 text-right">Min</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.lowStockProducts.map((p) => {
                    const sup =
                      typeof p.supplier === 'object' ? p.supplier.name : '—';
                    return (
                      <tr key={p._id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-slate-900">{p.name}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {p.sku}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{sup}</td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
                            p.quantity === 0 ? 'text-red-700' : 'text-amber-700'
                          }`}
                        >
                          {p.quantity}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-600">
                          {p.minStockLevel}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
