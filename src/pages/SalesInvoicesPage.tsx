import React, { useCallback, useEffect, useState } from 'react';
import { Search, FileText } from 'lucide-react';
import { apiRequest } from '../api/client.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency, formatDateTime } from '../utils/format.ts';
import type { Invoice, PaginationMeta } from '../types/index.ts';
import { InvoiceModal } from '../components/InvoiceModal.tsx';
import { Pagination } from '../components/Pagination.tsx';

export function SalesInvoicesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest<{
        success: boolean;
        data: Invoice[];
        pagination: PaginationMeta;
      }>(`/api/invoices?${params.toString()}`);
      setInvoices(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to load invoices.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, showToast]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const title =
    user?.role === 'customer'
      ? 'My Purchase History & Invoices'
      : user?.role === 'staff'
        ? 'My Sales & Invoices'
        : 'Sales & Tax Invoices';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500">
          {user?.role === 'customer'
            ? 'View and print or download GST invoices for your orders'
            : 'Completed sales bills with GST breakdown and printable invoices'}
        </p>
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
            placeholder="Search invoice #, customer name, or phone..."
            className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-teal-700 focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No sales invoices found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-2.5 pr-4">Invoice Number</th>
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Payment</th>
                  <th className="py-2.5 px-3 text-right">Subtotal</th>
                  <th className="py-2.5 px-3 text-right">GST</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 pl-3 text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-mono font-medium text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDateTime(inv.issuedAt)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-900">
                        {inv.customerSnapshot.name}
                      </div>
                      {inv.customerSnapshot.phone && (
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {inv.customerSnapshot.phone}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 uppercase text-slate-600">
                      {inv.paymentMethod}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatCurrency(inv.subtotal)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatCurrency(inv.gstTotal)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(inv.totalAmount)}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoice(inv)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors"
                      >
                        <FileText className="h-3 w-3" />
                        View / Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}
