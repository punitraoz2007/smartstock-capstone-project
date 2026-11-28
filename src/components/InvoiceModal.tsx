import React from 'react';
import { Printer, Download, X } from 'lucide-react';
import type { Invoice } from '../types/index.ts';
import { exportRowsToCsv, formatCurrency, formatDateTime } from '../utils/format.ts';

interface InvoiceModalProps {
  invoice: Invoice | null;
  onClose: () => void;
}

export function InvoiceModal({ invoice, onClose }: InvoiceModalProps) {
  if (!invoice) return null;

  const cgst = Math.round((invoice.gstTotal / 2) * 100) / 100;
  const sgst = Math.round((invoice.gstTotal - cgst) * 100) / 100;

  const handleDownloadCsv = () => {
    exportRowsToCsv(
      `${invoice.invoiceNumber}.csv`,
      ['SKU', 'Product', 'Qty', 'Unit Price', 'GST %', 'GST Amount', 'Line Total'],
      [
        ...invoice.items.map((item) => [
          item.sku,
          item.productName,
          item.quantity,
          item.unitPrice.toFixed(2),
          `${item.gstPercentage}%`,
          item.gstAmount.toFixed(2),
          item.lineTotal.toFixed(2),
        ]),
        ['', '', '', '', 'Subtotal', '', invoice.subtotal.toFixed(2)],
        ['', '', '', '', 'GST Total', '', invoice.gstTotal.toFixed(2)],
        ['', '', '', '', 'Discount', '', invoice.discount.toFixed(2)],
        ['', '', '', '', 'Grand Total', '', invoice.totalAmount.toFixed(2)],
      ]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Tax Invoice ${invoice.invoiceNumber}`}
    >
      <div className="print-only w-full max-w-3xl rounded-lg border border-slate-200 bg-white shadow-xl my-auto">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tax Invoice · {invoice.invoiceNumber}
            </h2>
            <p className="text-xs text-slate-500">
              Issued {formatDateTime(invoice.issuedAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="Close invoice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 text-sm text-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-slate-200 pb-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-teal-700">
                Tax Invoice
              </p>
              <h3 className="mt-1 text-xl font-bold text-slate-900">
                {invoice.businessSnapshot.name}
              </h3>
              {invoice.businessSnapshot.address && (
                <p className="mt-1 text-xs text-slate-600">
                  {invoice.businessSnapshot.address}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                Phone: {invoice.businessSnapshot.phone || '—'} · GSTIN:{' '}
                <span className="font-mono">
                  {invoice.businessSnapshot.gstin || '—'}
                </span>
              </p>
            </div>

            <div className="sm:text-right">
              <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                {invoice.invoiceNumber}
              </div>
              <div className="mt-1 text-xs text-slate-600 tabular-nums">
                Date: {formatDateTime(invoice.issuedAt)}
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Payment: {invoice.paymentMethod.toUpperCase()}
                {invoice.paymentReference ? ` · Ref: ${invoice.paymentReference}` : ''}
              </div>
              <div className="mt-1 text-xs font-semibold text-emerald-700">
                Status: {invoice.paymentStatus === 'paid' ? 'Paid' : 'Refunded'}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 pb-5 text-xs">
            <div>
              <p className="font-semibold text-slate-900">Billed To</p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {invoice.customerSnapshot.name}
              </p>
              {invoice.customerSnapshot.phone && (
                <p className="text-slate-600 tabular-nums">
                  Phone: {invoice.customerSnapshot.phone}
                </p>
              )}
              {invoice.customerSnapshot.email && (
                <p className="text-slate-600">{invoice.customerSnapshot.email}</p>
              )}
              {invoice.customerSnapshot.address && (
                <p className="text-slate-600">{invoice.customerSnapshot.address}</p>
              )}
              {invoice.customerSnapshot.gstin && (
                <p className="font-mono text-slate-600">
                  GSTIN: {invoice.customerSnapshot.gstin}
                </p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="font-semibold text-slate-900">Cashier / Billed By</p>
              <p className="mt-1 text-slate-700">
                {typeof invoice.issuedBy === 'object' && invoice.issuedBy?.name
                  ? invoice.issuedBy.name
                  : 'Authorized Staff'}
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pr-3">Item &amp; SKU</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">GST</th>
                  <th className="py-2.5 pl-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {invoice.items.map((item, idx) => (
                  <tr key={`${item.sku}-${idx}`}>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900">{item.productName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {item.sku}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {item.gstPercentage}% ({formatCurrency(item.gstAmount)})
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono font-medium tabular-nums text-slate-900">
                      {formatCurrency(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end border-t border-slate-200 pt-5">
            <div className="w-full max-w-xs space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Taxable Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(invoice.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>CGST (50%)</span>
                <span className="font-mono tabular-nums">{formatCurrency(cgst)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>SGST (50%)</span>
                <span className="font-mono tabular-nums">{formatCurrency(sgst)}</span>
              </div>
              {invoice.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">
                    -{formatCurrency(invoice.discount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm font-bold text-slate-900">
                <span>Grand Total</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(invoice.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-8 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-400">
            This is a computer-generated GST tax invoice issued by{' '}
            {invoice.businessSnapshot.name}.
          </p>
        </div>
      </div>
    </div>
  );
}
