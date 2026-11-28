import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import { apiRequest } from '../api/client.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency } from '../utils/format.ts';
import type { Category, PaginationMeta, Product, Supplier } from '../types/index.ts';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { Pagination } from '../components/Pagination.tsx';

export function ProductsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canEdit = user?.role === 'admin' || user?.role === 'manager';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [gstPercentage, setGstPercentage] = useState('18');
  const [quantity, setQuantity] = useState('0');
  const [minStockLevel, setMinStockLevel] = useState('5');
  const [unit, setUnit] = useState('pcs');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
      });
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter) params.set('category', categoryFilter);
      if (stockFilter !== 'all') params.set('stockStatus', stockFilter);

      const res = await apiRequest<{
        success: boolean;
        data: Product[];
        pagination: PaginationMeta;
      }>(`/api/products?${params.toString()}`);
      setProducts(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load products.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, stockFilter, showToast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    apiRequest<{ success: boolean; data: Category[] }>('/api/categories')
      .then((res) => setCategories(res.data))
      .catch(() => {});
    if (canEdit) {
      apiRequest<{ success: boolean; data: Supplier[] }>('/api/suppliers?limit=100')
        .then((res) => setSuppliers(res.data))
        .catch(() => {});
    }
  }, [canEdit]);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setSku('');
    setBarcode('');
    setCategoryId(categories[0]?._id || '');
    setSupplierId(suppliers[0]?._id || '');
    setPurchasePrice('');
    setSellingPrice('');
    setGstPercentage('18');
    setQuantity('0');
    setMinStockLevel('5');
    setUnit('pcs');
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditing(product);
    setName(product.name);
    setSku(product.sku);
    setBarcode(product.barcode || '');
    setCategoryId(
      typeof product.category === 'object' ? product.category._id : product.category
    );
    setSupplierId(
      typeof product.supplier === 'object' ? product.supplier._id : product.supplier
    );
    setPurchasePrice(String(product.purchasePrice));
    setSellingPrice(String(product.sellingPrice));
    setGstPercentage(String(product.gstPercentage));
    setQuantity(String(product.quantity));
    setMinStockLevel(String(product.minStockLevel));
    setUnit(product.unit || 'pcs');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId || !supplierId) {
      showToast('Please select both a category and a supplier.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        barcode: barcode.trim(),
        category: categoryId,
        supplier: supplierId,
        purchasePrice: Number(purchasePrice),
        sellingPrice: Number(sellingPrice),
        gstPercentage: Number(gstPercentage),
        ...(editing ? {} : { quantity: Number(quantity) }),
        minStockLevel: Number(minStockLevel),
        unit: unit.trim() || 'pcs',
      };

      if (editing) {
        await apiRequest(`/api/products/${editing._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Product updated successfully.', 'success');
      } else {
        await apiRequest('/api/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Product created successfully.', 'success');
      }
      setModalOpen(false);
      await fetchProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/api/products/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Product deleted.', 'success');
      setDeleteTarget(null);
      await fetchProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Product Catalog</h2>
          <p className="text-xs text-slate-500">
            Manage SKUs, pricing, GST rates, and reorder thresholds
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        )}
      </div>

      {/* Filters Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, SKU, or barcode..."
              className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-teal-700 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-teal-700 focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 self-start lg:self-auto">
          {[
            { id: 'all', label: 'All' },
            { id: 'in', label: 'In Stock' },
            { id: 'low', label: 'Low Stock' },
            { id: 'out', label: 'Out' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStockFilter(tab.id);
                setPage(1);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                stockFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No products match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-2.5 pr-4">Product &amp; SKU</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3 text-right">Purchase</th>
                  <th className="py-2.5 px-3 text-right">Selling</th>
                  <th className="py-2.5 px-3 text-right">GST</th>
                  <th className="py-2.5 px-3 text-right">Stock</th>
                  {canEdit && <th className="py-2.5 pl-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const catName =
                    typeof p.category === 'object' ? p.category.name : '—';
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
                          {p.barcode ? ` · ${p.barcode}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{catName}</td>
                      <td className="py-3 px-3 text-slate-600">{supName}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrency(p.purchasePrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(p.sellingPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {p.gstPercentage}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            isOut
                              ? 'text-red-700'
                              : isLow
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {p.quantity} {p.unit}
                        </span>
                        <div className="text-[11px] text-slate-400">
                          Min: {p.minStockLevel}
                        </div>
                      </td>
                      {canEdit && (
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="inline-flex items-center p-1.5 text-slate-500 hover:text-teal-700 transition-colors"
                            aria-label={`Edit ${p.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="inline-flex items-center p-1.5 text-slate-500 hover:text-red-700 transition-colors"
                            aria-label={`Delete ${p.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white p-6 shadow-xl my-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-5">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="e.g. MON-DEL-24"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Barcode (Optional)
                  </label>
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="">Select category...</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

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
                    Purchase Price (INR)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Selling Price (INR)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    GST Percentage (%)
                  </label>
                  <select
                    value={gstPercentage}
                    onChange={(e) => setGstPercentage(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="pcs / box / ream"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>

                {!editing && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Opening Quantity
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="1"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Minimum Stock Alert Level
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    value={minStockLevel}
                    onChange={(e) => setMinStockLevel(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.sku})? This action cannot be undone.`}
        confirmLabel="Delete Product"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
