import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Plus, Minus, Trash2, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client.ts';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency } from '../utils/format.ts';
import type { Category, Customer, Invoice, Product } from '../types/index.ts';
import { InvoiceModal } from '../components/InvoiceModal.tsx';

interface CartLine {
  product: Product;
  quantity: number;
}

export function PosBillingPage() {
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi'>('cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [issuedInvoice, setIssuedInvoice] = useState<Invoice | null>(null);

  const loadPosData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes, custRes] = await Promise.all([
        apiRequest<{ success: boolean; data: Product[] }>('/api/products?limit=100'),
        apiRequest<{ success: boolean; data: Category[] }>('/api/categories'),
        apiRequest<{ success: boolean; data: Customer[] }>('/api/customers?limit=100'),
      ]);
      setProducts(prodRes.data.filter((p) => p.isActive));
      setCategories(catRes.data);
      setCustomers(custRes.data);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load POS catalog.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catId = typeof p.category === 'object' ? p.category._id : p.category;
      if (selectedCategory !== 'all' && catId !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [products, search, selectedCategory]);

  const addToCart = (product: Product) => {
    if (product.quantity <= 0) {
      showToast(`${product.name} is currently out of stock.`, 'error');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((line) => line.product._id === product._id);
      if (existing) {
        if (existing.quantity >= product.quantity) {
          showToast(
            `Cannot exceed available stock (${product.quantity} ${product.unit}).`,
            'error'
          );
          return prev;
        }
        return prev.map((line) =>
          line.product._id === product._id
            ? { ...line, quantity: line.quantity + 1 }
            : line
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product._id !== productId) return line;
          if (nextQty <= 0) return null;
          if (nextQty > line.product.quantity) {
            showToast(
              `Only ${line.product.quantity} ${line.product.unit} available in stock.`,
              'error'
            );
            return { ...line, quantity: line.product.quantity };
          }
          return { ...line, quantity: nextQty };
        })
        .filter((item): item is CartLine => item !== null)
    );
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let gstTotal = 0;
    for (const line of cart) {
      const lineSub = line.product.sellingPrice * line.quantity;
      const lineGst = lineSub * (line.product.gstPercentage / 100);
      subtotal += lineSub;
      gstTotal += lineGst;
    }
    subtotal = Math.round(subtotal * 100) / 100;
    gstTotal = Math.round(gstTotal * 100) / 100;
    const parsedDiscount = Math.max(0, Number(discount) || 0);
    const gross = Math.round((subtotal + gstTotal) * 100) / 100;
    const appliedDiscount = Math.min(parsedDiscount, gross);
    const grandTotal = Math.round((gross - appliedDiscount) * 100) / 100;
    return { subtotal, gstTotal, appliedDiscount, grandTotal };
  }, [cart, discount]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      showToast('Add at least one product to the cart before billing.', 'error');
      return;
    }
    if (paymentMethod === 'upi' && !paymentReference.trim()) {
      showToast('Please enter the UPI Transaction Reference ID.', 'error');
      return;
    }

    setSubmitting(true);
    const clientRequestId = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await apiRequest<{
        success: boolean;
        data: { invoice: Invoice };
      }>('/api/sales', {
        method: 'POST',
        body: JSON.stringify({
          customerId: selectedCustomerId || undefined,
          customerName: walkInName.trim() || undefined,
          customerPhone: walkInPhone.trim() || undefined,
          items: cart.map((c) => ({
            product: c.product._id,
            quantity: c.quantity,
          })),
          discount: totals.appliedDiscount,
          paymentMethod,
          paymentReference: paymentReference.trim(),
          clientRequestId,
        }),
      });

      showToast(
        `Sale completed. Invoice ${res.data.invoice.invoiceNumber} generated.`,
        'success'
      );
      setIssuedInvoice(res.data.invoice);
      setCart([]);
      setDiscount('0');
      setPaymentReference('');
      setWalkInName('');
      setWalkInPhone('');
      await loadPosData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to complete sale.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Catalog Pane */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name, SKU, or scan barcode..."
              className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setSelectedCategory(cat._id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedCategory === cat._id
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((k) => (
              <div
                key={k}
                className="h-28 rounded-lg border border-slate-200 bg-white animate-pulse"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No matching products found.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredProducts.map((product) => {
              const outOfStock = product.quantity <= 0;
              const lowStock =
                product.quantity > 0 && product.quantity <= product.minStockLevel;
              const inCart = cart.find((c) => c.product._id === product._id)?.quantity || 0;

              return (
                <button
                  key={product._id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={`text-left rounded-lg border border-slate-200 bg-white p-4 transition-colors ${
                    outOfStock
                      ? 'opacity-55 cursor-not-allowed'
                      : 'hover:border-teal-600 hover:bg-teal-50/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {product.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 font-mono">
                        {product.sku} · GST {product.gstPercentage}%
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                      {formatCurrency(product.sellingPrice)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span
                      className={`font-medium tabular-nums ${
                        outOfStock
                          ? 'text-red-700'
                          : lowStock
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {outOfStock
                        ? 'Out of stock'
                        : `${product.quantity} ${product.unit} available`}
                    </span>
                    {inCart > 0 && (
                      <span className="font-mono font-semibold text-teal-700 tabular-nums">
                        {inCart} in cart
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Cart & GST Billing Pane */}
      <form
        onSubmit={handleCheckout}
        className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 space-y-5 lg:sticky lg:top-24"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Current Bill</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {cart.reduce((s, c) => s + c.quantity, 0)} item(s) selected
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs font-medium text-red-700 hover:underline"
            >
              Clear Cart
            </button>
          )}
        </div>

        {/* Customer Selection */}
        <div className="space-y-3">
          <div>
            <label
              htmlFor="pos-customer"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Customer Account (Optional)
            </label>
            <select
              id="pos-customer"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          {!selectedCustomerId && (
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                placeholder="Customer name"
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              <input
                type="tel"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                placeholder="Phone number"
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Cart Items */}
        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border-y border-slate-200">
          {cart.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Select products from the catalog to build an invoice.
            </p>
          ) : (
            cart.map((line) => {
              const lineSub = line.product.sellingPrice * line.quantity;
              const lineGst = lineSub * (line.product.gstPercentage / 100);
              return (
                <div key={line.product._id} className="py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {line.product.name}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {formatCurrency(line.product.sellingPrice)} × {line.quantity} · GST{' '}
                      {line.product.gstPercentage}%
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.product._id, line.quantity - 1)}
                      className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.product._id, line.quantity + 1)}
                      className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="w-20 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(lineSub + lineGst)}
                  </div>

                  <button
                    type="button"
                    onClick={() => updateCartQty(line.product._id, 0)}
                    className="text-slate-400 hover:text-red-700 p-1"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Discount & Payment Method */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="pos-discount"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Discount (INR)
              </label>
              <input
                id="pos-discount"
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Payment Method
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`rounded py-1 text-xs font-medium transition-colors ${
                    paymentMethod === 'cash'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi')}
                  className={`rounded py-1 text-xs font-medium transition-colors ${
                    paymentMethod === 'upi'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  UPI
                </button>
              </div>
            </div>
          </div>

          {paymentMethod === 'upi' && (
            <div>
              <label
                htmlFor="pos-upi-ref"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                UPI Transaction Reference ID
              </label>
              <input
                id="pos-upi-ref"
                type="text"
                required
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. UPI-4095819204"
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Automatic GST Summary */}
        <div className="space-y-1.5 border-t border-slate-200 pt-4 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal (Excl. GST)</span>
            <span className="font-mono tabular-nums">{formatCurrency(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Total GST</span>
            <span className="font-mono tabular-nums">{formatCurrency(totals.gstTotal)}</span>
          </div>
          {totals.appliedDiscount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(totals.appliedDiscount)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
            <span>Final Payable</span>
            <span className="font-mono tabular-nums">
              {formatCurrency(totals.grandTotal)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || cart.length === 0}
          className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 transition-colors disabled:opacity-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {submitting ? 'Processing Sale...' : 'Complete Sale & Generate Invoice'}
        </button>
      </form>

      <InvoiceModal invoice={issuedInvoice} onClose={() => setIssuedInvoice(null)} />
    </div>
  );
}
