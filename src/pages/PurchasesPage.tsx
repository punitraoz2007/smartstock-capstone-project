import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import { apiRequest } from '../api/client.ts';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency, formatDateTime } from '../utils/format.ts';
import type { PaginationMeta, Product, Purchase, Supplier } from '../types/index.ts';
import { Pagination } from '../components/Pagination.tsx';

interface DraftPurchaseLine {
  product: string;
  quantity: string;
  unitCost: string;
}

export function PurchasesPage() {
  const { showToast } = useToast();

  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftPurchaseLine[]>([]);
  const [detailPurchase, setDetailPurchase] = useState<Purchase | null>(null);

  const loadPurchases = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest<{
        success: boolean;
        data: Purchase[];
        pagination: PaginationMeta;
      }>(`/api/purchases?${params.toString()}`);
      setPurchases(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load purchases.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, showToast]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  useEffect(() => {
    Promise.all([
      apiRequest<{ success: boolean; data: Supplier[] }>('/api/suppliers?limit=100'),
      apiRequest<{ success: boolean; data: Product[] }>('/api/products?limit=100'),
    ])
      .then(([supRes, prodRes]) => {
        setSuppliers(supRes.data);
        setProducts(prodRes.data);
      })
      .catch(() => {});
  }, []);

  const openCreateModal = () => {
    setSupplierId(suppliers[0]?._id || '');
    setNotes('');
    const firstProd = products[0];
    setLines(
      firstProd
        ? [
            {
              product: firstProd._id,
              quantity: '10',
              unitCost: String(firstProd.purchasePrice),
            },
          ]
        : []
    );
    setModalOpen(true);
  };

  const addLine = () => {
    const firstProd = products[0];
    if (!firstProd) return;
    setLines((prev) => [
      ...prev,
      {
        product: firstProd._id,
        quantity: '5',
        unitCost: String(firstProd.purchasePrice),
      },
    ]);
  };

  const updateLine = (idx: number, patch: Partial<DraftPurchaseLine>) => {
    setLines((prev) =>
      prev.map((line, i) => {
        if (i !== idx) return line;
        const updated = { ...line, ...patch };
        if (patch.product) {
          const p = products.find((item) => item._id === patch.product);
          if (p) updated.unitCost = String(p.purchasePrice);
        }
        return updated;
      })
    );
  };

  const removeLine = (idx: number) => {
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const draftTotals = lines.reduce(
    (acc, line) => {
      const prod = products.find((p) => p._id === line.product);
      const qty = Math.max(0, Number(line.quantity) || 0);
      const cost = Math.max(0, Number(line.unitCost) || 0);
      const sub = qty * cost;
      const gst = sub * ((prod?.gstPercentage || 0) / 100);
      return {
        subtotal: acc.subtotal + sub,
        gstTotal: acc.gstTotal + gst,
        total: acc.total + sub + gst,
      };
    },
    { subtotal: 0, gstTotal: 0, total: 0 }
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || lines.length === 0) {
      showToast('Select a supplier and add at least one product.', 'error');
      return;
    }

    setSaving(true);
    try {
      await apiRequest('/api/purchases', {
        method: 'POST',
        body: JSON.stringify({
          supplier: supplierId,
          notes: notes.trim(),
          items: lines.map((l) => ({
            product: l.product,
            quantity: Number(l.quantity),
            unitCost: Number(l.unitCost),
          })),
        }),
      });
      showToast('Purchase recorded and inventory replenished.', 'success');
      setModalOpen(false);
      await loadPurchases();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to create purchase.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Purchase Orders</h2>
          <p className="text-xs text-slate-500">
            Record supplier restocks and automatically update inventory counts
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Purchase
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="relative max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search PO number..."
            className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-teal-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : purchases.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No purchase orders found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-2.5 pr-4">PO Number</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3 text-right">Items</th>
                  <th className="py-2.5 px-3 text-right">GST</th>
                  <th className="py-2.5 px-3 text-right">Total Cost</th>
                  <th className="py-2.5 pl-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((po) => {
                  const sup =
                    typeof po.supplier === 'object' ? po.supplier.name : '—';
                  return (
                    <tr key={po._id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-mono font-medium text-slate-900">
                        {po.purchaseNumber}
                      </td>
                      <td className="py-3 px-3 text-slate-600 tabular-nums">
                        {formatDateTime(po.purchaseDate)}
                      </td>
                      <td className="py-3 px-3 text-slate-700">{sup}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {po.items.reduce((s, i) => s + i.quantity, 0)} units
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrency(po.gstTotal)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(po.totalAmount)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDetailPurchase(po)}
                          className="text-xs font-medium text-teal-700 hover:underline"
                        >
                          View Items
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Create Purchase Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-6 shadow-xl my-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                Record Supplier Purchase
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Supplier
                  </label>
                  <select
                    required
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="">Select supplier...</option>
                    {suppliers.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Supplier invoice ref or remarks"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Line Items
                  </span>
                  <button
                    type="button"
                    onClick={addLine}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Product Row
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {lines.map((line, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center rounded-md border border-slate-200 p-2"
                    >
                      <div className="col-span-6">
                        <select
                          value={line.product}
                          onChange={(e) =>
                            updateLine(idx, { product: e.target.value })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                        >
                          {products.map((p) => (
                            <option key={p._id} value={p._id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(idx, { quantity: e.target.value })
                          }
                          placeholder="Qty"
                          className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={line.unitCost}
                          onChange={(e) =>
                            updateLine(idx, { unitCost: e.target.value })
                          }
                          placeholder="Unit cost"
                          className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-teal-700 focus:outline-none"
                        />
                      </div>
                      <div className="col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          disabled={lines.length === 1}
                          className="p-1 text-slate-400 hover:text-red-700 disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 flex items-center justify-between text-xs">
                <div className="text-slate-600 space-x-4">
                  <span className="font-mono tabular-nums">
                    Subtotal: {formatCurrency(draftTotals.subtotal)}
                  </span>
                  <span className="font-mono tabular-nums">
                    GST: {formatCurrency(draftTotals.gstTotal)}
                  </span>
                </div>
                <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                  Total: {formatCurrency(draftTotals.total)}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {saving ? 'Recording...' : 'Save Purchase & Update Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View PO Details Modal */}
      {detailPurchase && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 font-mono">
                  {detailPurchase.purchaseNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  {formatDateTime(detailPurchase.purchaseDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailPurchase(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Product</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit Cost</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detailPurchase.items.map((item, i) => (
                  <tr key={i}>
                    <td className="py-2">
                      <div className="font-medium text-slate-900">
                        {item.productName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {item.sku} · GST {item.gstPercentage}%
                      </div>
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {formatCurrency(item.unitCost)}
                    </td>
                    <td className="py-2 text-right font-mono font-semibold tabular-nums">
                      {formatCurrency(item.totalCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 border-t border-slate-200 pt-3 text-right font-mono text-sm font-bold text-slate-900 tabular-nums">
              Total Paid: {formatCurrency(detailPurchase.totalAmount)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
