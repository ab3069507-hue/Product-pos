import React, { useState, useMemo, useEffect } from 'react';
import {
  RotateCcw,
  Search,
  Check,
  X,
  Eye,
  PackageCheck,
} from 'lucide-react';
import { Invoice, SaleReturn } from '../types/store';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

interface ReturnsPageProps {
  invoices: Invoice[];
  returns: SaleReturn[];
  currency: string;
  treasuryBalance: number;
  preselectedInvoiceId?: string | null;
  onClearPreselectedInvoice: () => void;
  getReturnedMapForInvoice: (invoiceId: string) => Record<string, number>;
  onCreateReturn: (
    invoiceId: string,
    requestedItems: Array<{ productId: string; quantity: number }>,
    reason: string
  ) => SaleReturn | null;
}

export function ReturnsPage({
  invoices,
  returns,
  currency,
  treasuryBalance,
  preselectedInvoiceId,
  onClearPreselectedInvoice,
  getReturnedMapForInvoice,
  onCreateReturn,
}: ReturnsPageProps) {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});
  const [reason, setReason] = useState('');
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [viewingReturn, setViewingReturn] = useState<SaleReturn | null>(null);

  useEffect(() => {
    if (preselectedInvoiceId) {
      setSelectedInvoiceId(preselectedInvoiceId);
      setReturnQuantities({});
      onClearPreselectedInvoice();
    }
  }, [preselectedInvoiceId, onClearPreselectedInvoice]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  // Invoices that still have at least 1 unit eligible for return
  const returnableInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const retMap = getReturnedMapForInvoice(inv.id);
      return inv.items.some((it) => it.quantity - (retMap[it.productId] || 0) > 0);
    });
  }, [invoices, getReturnedMapForInvoice]);

  const selectedInvoice = useMemo(
    () => invoices.find((inv) => inv.id === selectedInvoiceId) || null,
    [invoices, selectedInvoiceId]
  );

  const selectedInvoiceReturnedMap = useMemo(() => {
    if (!selectedInvoice) return {};
    return getReturnedMapForInvoice(selectedInvoice.id);
  }, [selectedInvoice, getReturnedMapForInvoice]);

  const netRatio = useMemo(() => {
    if (!selectedInvoice || selectedInvoice.subtotal <= 0) return 1;
    return selectedInvoice.total / selectedInvoice.subtotal;
  }, [selectedInvoice]);

  const previewSummary = useMemo(() => {
    if (!selectedInvoice) return { units: 0, refund: 0 };
    let units = 0;
    let refund = 0;
    for (const item of selectedInvoice.items) {
      const qty = returnQuantities[item.productId] || 0;
      if (qty > 0) {
        units += qty;
        const unitRefund = Number((item.unitPrice * netRatio).toFixed(2));
        refund += Number((unitRefund * qty).toFixed(2));
      }
    }
    return { units, refund: Number(refund.toFixed(2)) };
  }, [selectedInvoice, returnQuantities, netRatio]);

  const metrics = useMemo(() => {
    const totalReturns = returns.length;
    const totalReturnedUnits = returns.reduce(
      (sum, r) => sum + r.items.reduce((s, it) => s + it.quantity, 0),
      0
    );
    const totalRefunded = returns.reduce((sum, r) => sum + r.totalRefund, 0);
    return {
      totalReturns,
      totalReturnedUnits,
      totalRefunded,
    };
  }, [returns]);

  const filteredReturns = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return returns;
    return returns.filter(
      (r) =>
        r.returnNumber.toLowerCase().includes(q) ||
        r.invoiceNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.items.some((it) => it.name.toLowerCase().includes(q))
    );
  }, [returns, search]);

  const handleSelectFullInvoiceReturn = () => {
    if (!selectedInvoice) return;
    const next: Record<string, number> = {};
    for (const item of selectedInvoice.items) {
      const remaining =
        item.quantity - (selectedInvoiceReturnedMap[item.productId] || 0);
      if (remaining > 0) {
        next[item.productId] = remaining;
      }
    }
    setReturnQuantities(next);
  };

  const handleSubmitReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || previewSummary.units <= 0) return;

    const requestedItems = Object.entries(returnQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([productId, quantity]) => ({ productId, quantity }));

    const created = onCreateReturn(selectedInvoice.id, requestedItems, reason);
    if (created) {
      showToast(
        `تم تسجيل المرتجع ${created.returnNumber}: أُعيد ${previewSummary.units} قطعة للمخزون وخُصم ${formatCurrency(
          created.totalRefund,
          currency
        )} من الخزنة تلقائياً.`
      );
      setSelectedInvoiceId('');
      setReturnQuantities({});
      setReason('');
    }
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 bg-teal-50 border border-teal-200 text-teal-900 px-4 py-3 rounded-lg text-sm font-medium"
        >
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-teal-700 hover:text-teal-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">إجمالي عمليات المرتجع</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatNumber(metrics.totalReturns)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            القطع المسترجعة (المضافة للمخزون)
          </div>
          <div className="mt-1.5 text-2xl font-bold text-teal-700 font-mono-num">
            + {formatNumber(metrics.totalReturnedUnits)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            إجمالي المبالغ المستردة من الخزنة
          </div>
          <div className="mt-1.5 text-2xl font-bold text-red-600 font-mono-num">
            - {formatCurrency(metrics.totalRefunded, currency)}
          </div>
        </div>
      </div>

      {/* Create Return Form Linked to Invoice -> Stock -> Treasury */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              تسجيل مرتجع جديد (مربوط بالفاتورة والمخزون والخزنة)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              اختر الفاتورة وحدد الكميات المسترجعة لإضافتها للمخزون وخصم قيمتها من الخزنة تلقائياً
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitReturn} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                اختر الفاتورة المراد الاسترجاع منها *
              </label>
              <select
                value={selectedInvoiceId}
                onChange={(e) => {
                  setSelectedInvoiceId(e.target.value);
                  setReturnQuantities({});
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">
                  {returnableInvoices.length === 0
                    ? 'لا توجد فواتير متاحة للاسترجاع'
                    : '— اختر رقم الفاتورة —'}
                </option>
                {returnableInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoiceNumber} — {inv.customerName} (
                    {formatCurrency(inv.total, currency)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                سبب المرتجع (اختياري)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="مثال: استبدال مقاس، عيب صناعة، رغبة العميل..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {selectedInvoice && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs text-slate-600">
                  أصناف الفاتورة <strong className="font-mono-num">{selectedInvoice.invoiceNumber}</strong>
                  {selectedInvoice.discount > 0 && (
                    <span className="mr-2 text-amber-700">
                      (يتم احتساب الاسترداد بنسبة صافي الفاتورة بعد الخصم)
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleSelectFullInvoiceReturn}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                >
                  تحديد استرجاع كامل المتاح
                </button>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-sm text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-3">المنتج</th>
                      <th className="py-2.5 px-3 text-center">المباع</th>
                      <th className="py-2.5 px-3 text-center">مسترجع سابقاً</th>
                      <th className="py-2.5 px-3 text-center">المتاح للاسترجاع</th>
                      <th className="py-2.5 px-3 text-center">كمية المرتجع الآن</th>
                      <th className="py-2.5 px-3 text-left">قيمة الاسترداد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInvoice.items.map((item) => {
                      const prevRet =
                        selectedInvoiceReturnedMap[item.productId] || 0;
                      const remaining = Math.max(0, item.quantity - prevRet);
                      const chosen = returnQuantities[item.productId] || 0;
                      const unitRefund = Number(
                        (item.unitPrice * netRatio).toFixed(2)
                      );
                      const lineRefund = Number((unitRefund * chosen).toFixed(2));

                      return (
                        <tr key={item.productId}>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-900">
                              {item.name}
                            </div>
                            <div className="text-xs text-slate-500 font-mono-num">
                              {item.code}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono-num">
                            {item.quantity} {item.unitName || ''}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono-num text-slate-500">
                            {prevRet}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono-num font-semibold text-slate-800">
                            {remaining}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              max={remaining}
                              disabled={remaining === 0}
                              value={chosen}
                              onChange={(e) => {
                                const parsed = parseFloat(e.target.value || '0');
                                const val = Math.max(
                                  0,
                                  Math.min(
                                    remaining,
                                    Number.isNaN(parsed) ? 0 : Number(parsed.toFixed(3))
                                  )
                                );
                                setReturnQuantities((prev) => ({
                                  ...prev,
                                  [item.productId]: val,
                                }));
                              }}
                              className="w-20 px-2 py-1 text-center text-sm font-mono-num border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-left font-mono-num font-semibold text-red-600">
                            {formatCurrency(lineRefund, currency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-4 flex-wrap">
                    <span className="text-slate-600">
                      ستعود للمخزون:{' '}
                      <strong className="font-mono-num text-teal-800">
                        + {previewSummary.units} قطعة
                      </strong>
                    </span>
                    <span className="text-slate-600">
                      سيُخصم من الخزنة:{' '}
                      <strong className="font-mono-num text-red-600">
                        - {formatCurrency(previewSummary.refund, currency)}
                      </strong>
                    </span>
                    <span className="text-slate-500 text-xs">
                      (رصيد الخزنة بعد المرتجع:{' '}
                      <span className="font-mono-num font-semibold">
                        {formatCurrency(
                          treasuryBalance - previewSummary.refund,
                          currency
                        )}
                      </span>
                      )
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={previewSummary.units <= 0}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>تأكيد المرتجع وتحديث المخزون والخزنة</span>
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Returns History Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="text-base font-bold text-slate-900">سجل المرتجعات</h3>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث برقم المرتجع أو الفاتورة أو العميل..."
              className="w-full pr-9 pl-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
            />
          </div>
        </div>

        {filteredReturns.length === 0 ? (
          <div className="p-10 text-center">
            <RotateCcw className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-600">
              {returns.length === 0
                ? 'لا توجد مرتجعات مسجلة حتى الآن.'
                : 'لا توجد مرتجعات مطابقة للبحث.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">رقم المرتجع</th>
                  <th className="py-3 px-4">رقم الفاتورة</th>
                  <th className="py-3 px-4">التاريخ والوقت</th>
                  <th className="py-3 px-4">العميل</th>
                  <th className="py-3 px-4 text-center">القطع المرتجعة</th>
                  <th className="py-3 px-4">السبب</th>
                  <th className="py-3 px-4 text-left">المبلغ المسترد</th>
                  <th className="py-3 px-4 text-left">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReturns.map((ret) => {
                  const totalUnits = ret.items.reduce(
                    (s, it) => s + it.quantity,
                    0
                  );
                  return (
                    <tr key={ret.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                        {ret.returnNumber}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-teal-800 whitespace-nowrap">
                        {ret.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(ret.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {ret.customerName}
                      </td>
                      <td className="py-3 px-4 text-center font-mono-num text-teal-700 font-semibold">
                        + {totalUnits}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">
                        {ret.reason}
                      </td>
                      <td className="py-3 px-4 text-left font-mono-num font-bold text-red-600 whitespace-nowrap">
                        - {formatCurrency(ret.totalRefund, currency)}
                      </td>
                      <td className="py-3 px-4 text-left">
                        <button
                          type="button"
                          onClick={() => setViewingReturn(ret)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>عرض</span>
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

      {/* Return Details Modal */}
      {viewingReturn && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900 font-mono-num">
                  مرتجع {viewingReturn.returnNumber}
                </h2>
                <div className="text-xs text-slate-500 mt-0.5">
                  فاتورة {viewingReturn.invoiceNumber} ·{' '}
                  {viewingReturn.customerName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingReturn(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span>السبب: </span>
                <strong className="text-slate-900">{viewingReturn.reason}</strong>
                <span className="mx-2">·</span>
                <span>{formatDateTime(viewingReturn.createdAt)}</span>
              </div>

              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2 px-3">المنتج</th>
                    <th className="py-2 px-3 text-center">الكمية</th>
                    <th className="py-2 px-3 text-left">الاسترداد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewingReturn.items.map((item) => (
                    <tr key={item.productId}>
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-900">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {item.code}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-center font-mono-num">
                        {item.quantity}
                      </td>
                      <td className="py-2 px-3 text-left font-mono-num font-semibold text-red-600">
                        {formatCurrency(item.lineRefund, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-between items-center pt-3 border-t border-slate-200 text-sm font-bold">
                <span>إجمالي المبلغ المخصوم من الخزنة:</span>
                <span className="font-mono-num text-red-600">
                  - {formatCurrency(viewingReturn.totalRefund, currency)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
