import React, { useCallback, useEffect, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { apiRequest } from '../api/client.ts';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency, formatDateTime } from '../utils/format.ts';
import type { PaginationMeta, Product, StockTransaction } from '../types/index.ts';
import { Pagination } from '../components/Pagination.tsx';

interface InventoryOverviewResponse {
  success: boolean;
  summary: {
    totalSkus: number;
    totalUnits: number;
    lowStockCount: number;
    outOfStockCount: number;
    totalValuationCost: number;
    totalValuationRetail: number;
  };
  lowStockProducts: Product[];
  products: Product[];
}

export function InventoryPage() {
  const { showToast } = useToast();

  const [tab, setTab] = useState<'levels' | 'alerts' | 'ledger'>('levels');
  const [overview, setOverview] = useState<InventoryOverviewResponse | null>(null);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [txPagination, setTxPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    pages: 1,
  });
  const [txTypeFilter, setTxTypeFilter] = useState('');
  const [txPage, setTxPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [adjustQty, setAdjustQty] = useState('1');
  const [adjustReason, setAdjustReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<InventoryOverviewResponse>('/api/inventory/overview');
      setOverview(res);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load inventory.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadTransactions = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(txPage), limit: '20' });
      if (txTypeFilter) params.set('type', txTypeFilter);
      const res = await apiRequest<{
        success: boolean;
        data: StockTransaction[];
        pagination: PaginationMeta;
      }>(`/api/inventory/transactions?${params.toString()}`);
      setTransactions(res.data);
      setTxPagination(res.pagination);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load stock ledger.',
        'error'
      );
    }
  }, [txPage, txTypeFilter, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (tab === 'ledger') {
      loadTransactions();
    }
  }, [tab, loadTransactions]);

  const openAdjust = (product: Product) => {
    setAdjustProduct(product);
    setDirection('in');
    setAdjustQty('1');
    setAdjustReason('');
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustProduct) return;

    setSubmitting(true);
    try {
      await apiRequest('/api/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          productId: adjustProduct._id,
          direction,
          quantity: Number(adjustQty),
          reason: adjustReason.trim(),
        }),
      });
      showToast('Stock adjusted and recorded in ledger.', 'success');
      setAdjustProduct(null);
      await loadOverview();
      if (tab === 'ledger') await loadTransactions();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Adjustment failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const summary = overview?.summary;
  const activeList =
    tab === 'alerts' ? overview?.lowStockProducts || [] : overview?.products || [];

  return (
    <div className="space-y-6">
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Total Stock Units</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.totalUnits}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Across {summary.totalSkus} SKUs
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Cost Valuation</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(summary.totalValuationCost)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Purchase basis</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Retail Valuation</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(summary.totalValuationRetail)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Selling basis</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Reorder Alerts</p>
            <p
              className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                summary.lowStockCount > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {summary.lowStockCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {summary.outOfStockCount} out of stock
            </p>
          </div>
        </div>
      )}

      {/* Segmented Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('levels')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'levels'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Stock Levels
          </button>
          <button
            type="button"
            onClick={() => setTab('alerts')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'alerts'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Low-Stock Alerts ({overview?.lowStockProducts.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === 'ledger'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stock Transaction Ledger
          </button>
        </div>

        {tab === 'ledger' && (
          <select
            value={txTypeFilter}
            onChange={(e) => {
              setTxTypeFilter(e.target.value);
              setTxPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
          >
            <option value="">All Movement Types</option>
            <option value="purchase">Purchases (+)</option>
            <option value="sale">Sales (-)</option>
            <option value="adjustment_in">Manual Restock (+)</option>
            <option value="adjustment_out">Manual Deduction (-)</option>
            <option value="initial">Opening Balance</option>
          </select>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : tab === 'ledger' ? (
          <>
            {transactions.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No stock transactions recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-semibold text-slate-600">
                      <th className="py-2.5 pr-3">Timestamp</th>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3 text-right">Change</th>
                      <th className="py-2.5 px-3 text-right">Stock After</th>
                      <th className="py-2.5 px-3">Reference &amp; Reason</th>
                      <th className="py-2.5 pl-3">By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => {
                      const prod =
                        typeof tx.product === 'object'
                          ? tx.product
                          : { name: 'Product', sku: '', unit: '' };
                      const actor =
                        typeof tx.performedBy === 'object' ? tx.performedBy.name : '—';
                      const positive = tx.quantityChange > 0;
                      return (
                        <tr key={tx._id} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-3 text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateTime(tx.createdAt)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-900">{prod.name}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {prod.sku}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 uppercase text-[11px] font-medium text-slate-700">
                            {tx.type.replace('_', ' ')}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${
                              positive ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {positive ? `+${tx.quantityChange}` : tx.quantityChange}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                            {tx.newStock} {prod.unit}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            <span className="font-mono text-[11px] text-slate-800">
                              {tx.referenceNumber}
                            </span>
                            {tx.reason ? ` · ${tx.reason}` : ''}
                          </td>
                          <td className="py-2.5 pl-3 text-slate-600">{actor}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination pagination={txPagination} onPageChange={setTxPage} />
          </>
        ) : activeList.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            {tab === 'alerts'
              ? 'No low-stock products right now.'
              : 'No inventory items found.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-2.5 pr-4">Product &amp; SKU</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3 text-right">Current Stock</th>
                  <th className="py-2.5 px-3 text-right">Min Level</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeList.map((p) => {
                  const supName =
                    typeof p.supplier === 'object' ? p.supplier.name : '—';
                  const isOut = p.quantity === 0;
                  const isLow = p.quantity > 0 && p.quantity <= p.minStockLevel;
                  return (
                    <tr key={p._id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {p.sku}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{supName}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                        {p.quantity} {p.unit}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {p.minStockLevel} {p.unit}
                      </td>
                      <td className="py-3 px-3 font-medium">
                        {isOut ? (
                          <span className="text-red-700">Out of Stock</span>
                        ) : isLow ? (
                          <span className="text-amber-700">Low Stock</span>
                        ) : (
                          <span className="text-emerald-700">Healthy</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => openAdjust(p)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          Adjust
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock Adjustment Modal */}
      {adjustProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Adjust Stock Level
                </h3>
                <p className="text-xs text-slate-500">
                  {adjustProduct.name} · Current: {adjustProduct.quantity}{' '}
                  {adjustProduct.unit}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustProduct(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1">
                  Adjustment Type
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setDirection('in')}
                    className={`rounded py-1.5 text-xs font-medium transition-colors ${
                      direction === 'in'
                        ? 'bg-white text-emerald-800 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Stock In (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirection('out')}
                    className={`rounded py-1.5 text-xs font-medium transition-colors ${
                      direction === 'out'
                        ? 'bg-white text-red-800 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Stock Out (-)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quantity ({adjustProduct.unit})
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={direction === 'out' ? adjustProduct.quantity : undefined}
                  step="1"
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reason / Audit Note
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Damaged units removed, cycle count correction"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustProduct(null)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? 'Updating...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
