import { useState, useMemo } from 'react';
import {
  Search,
  FileText,
  FileSpreadsheet,
  Printer,
  Eye,
  RotateCcw,
  Receipt,
  X,
} from 'lucide-react';
import { Invoice, SaleReturn } from '../types/store';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';
import { exportInvoiceToExcel, exportInvoiceToPDF } from '../utils/exporters';

interface InvoicesPageProps {
  invoices: Invoice[];
  returns: SaleReturn[];
  currency: string;
  getReturnedMapForInvoice: (invoiceId: string) => Record<string, number>;
  onPrintInvoice: (invoice: Invoice) => void;
  onStartReturnFromInvoice: (invoiceId: string) => void;
}

type InvoiceReturnFilter = 'all' | 'clean' | 'returned';

export function InvoicesPage({
  invoices,
  returns,
  currency,
  getReturnedMapForInvoice,
  onPrintInvoice,
  onStartReturnFromInvoice,
}: InvoicesPageProps) {
  const [search, setSearch] = useState('');
  const [returnFilter, setReturnFilter] = useState<InvoiceReturnFilter>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const invoiceReturnStatus = useMemo(() => {
    const map: Record<
      string,
      { returnedUnits: number; totalUnits: number; refundedAmount: number }
    > = {};
    for (const inv of invoices) {
      const retMap = getReturnedMapForInvoice(inv.id);
      const totalUnits = inv.items.reduce((s, it) => s + it.quantity, 0);
      const returnedUnits = inv.items.reduce(
        (s, it) => s + (retMap[it.productId] || 0),
        0
      );
      const refundedAmount = returns
        .filter((r) => r.invoiceId === inv.id)
        .reduce((s, r) => s + r.totalRefund, 0);
      map[inv.id] = { returnedUnits, totalUnits, refundedAmount };
    }
    return map;
  }, [invoices, returns, getReturnedMapForInvoice]);

  const metrics = useMemo(() => {
    const totalSales = invoices.reduce((sum, inv) => sum + inv.total, 0);
    const totalRefunded = returns.reduce((sum, r) => sum + r.totalRefund, 0);
    const netSales = totalSales - totalRefunded;
    const avgInvoice = invoices.length > 0 ? totalSales / invoices.length : 0;
    return {
      count: invoices.length,
      totalSales,
      netSales,
      avgInvoice,
    };
  }, [invoices, returns]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      const status = invoiceReturnStatus[inv.id];
      const hasReturn = status && status.returnedUnits > 0;
      if (returnFilter === 'clean' && hasReturn) return false;
      if (returnFilter === 'returned' && !hasReturn) return false;

      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.items.some(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            it.code.toLowerCase().includes(q) ||
            it.barcode.toLowerCase().includes(q)
        )
      );
    });
  }, [invoices, search, returnFilter, invoiceReturnStatus]);

  const handleDownloadPdf = async (invoice: Invoice) => {
    setIsExportingPdf(true);
    try {
      await exportInvoiceToPDF(invoice, currency);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">إجمالي الفواتير</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatNumber(metrics.count)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">إجمالي المبيعات</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatCurrency(metrics.totalSales, currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">صافي المبيعات بعد المرتجع</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700 font-mono-num">
            {formatCurrency(metrics.netSales, currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">متوسط قيمة الفاتورة</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatCurrency(metrics.avgInvoice, currency)}
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث برقم الفاتورة، اسم العميل، أو اسم المنتج..."
            className="w-full pr-9 pl-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(
            [
              { id: 'all', label: 'كل الفواتير' },
              { id: 'clean', label: 'بدون مرتجع' },
              { id: 'returned', label: 'بها مرتجع' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setReturnFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                returnFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredInvoices.length === 0 ? (
          <div className="p-12 text-center">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              {invoices.length === 0
                ? 'لا توجد فواتير صادرة حتى الآن'
                : 'لا توجد فواتير مطابقة للبحث'}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {invoices.length === 0
                ? 'ستظهر جميع الفواتير الصادرة من نقطة البيع هنا تلقائياً مع خيارات العرض والتنزيل والاسترجاع.'
                : 'جرب تغيير كلمات البحث أو الفلتر لعرض الفواتير.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">رقم الفاتورة</th>
                  <th className="py-3 px-4">التاريخ والوقت</th>
                  <th className="py-3 px-4">العميل</th>
                  <th className="py-3 px-4 text-center">الأصناف / القطع</th>
                  <th className="py-3 px-4 text-left">الخصم</th>
                  <th className="py-3 px-4 text-left">الإجمالي</th>
                  <th className="py-3 px-4">الحالة</th>
                  <th className="py-3 px-4 text-left">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => {
                  const status = invoiceReturnStatus[inv.id] || {
                    returnedUnits: 0,
                    totalUnits: 0,
                    refundedAmount: 0,
                  };
                  const isFullReturn =
                    status.totalUnits > 0 &&
                    status.returnedUnits >= status.totalUnits;
                  const isPartialReturn =
                    status.returnedUnits > 0 &&
                    status.returnedUnits < status.totalUnits;

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(inv.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {inv.customerName}
                      </td>
                      <td className="py-3 px-4 text-center font-mono-num text-slate-700 whitespace-nowrap">
                        {inv.items.length} · {status.totalUnits} قطعة
                      </td>
                      <td className="py-3 px-4 text-left font-mono-num text-slate-600 whitespace-nowrap">
                        {formatCurrency(inv.discount, currency)}
                      </td>
                      <td className="py-3 px-4 text-left font-mono-num font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(inv.total, currency)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isFullReturn ? (
                          <span className="text-xs font-semibold text-red-600">
                            مرتجع بالكامل
                          </span>
                        ) : isPartialReturn ? (
                          <span className="text-xs font-semibold text-amber-600">
                            مرتجع جزئي ({status.returnedUnits})
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-emerald-700">
                            مكتملة
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-left">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(inv)}
                            title="عرض تفاصيل الفاتورة"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>تفاصيل</span>
                          </button>

                          {!isFullReturn && (
                            <button
                              type="button"
                              onClick={() => onStartReturnFromInvoice(inv.id)}
                              title="إنشاء مرتجع لهذه الفاتورة"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 whitespace-nowrap shrink-0"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>مرتجع</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isExportingPdf}
                            onClick={() => handleDownloadPdf(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 whitespace-nowrap shrink-0"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => exportInvoiceToExcel(inv, currency)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 whitespace-nowrap shrink-0"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>Excel</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onPrintInvoice(inv)}
                            title="طباعة الفاتورة"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Invoice Details Modal */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900 font-mono-num">
                  فاتورة {selectedInvoice.invoiceNumber}
                </h2>
                <div className="text-xs text-slate-500 mt-0.5">
                  {selectedInvoice.customerName} ·{' '}
                  {formatDateTime(selectedInvoice.createdAt)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-3">الكود</th>
                    <th className="py-2.5 px-3">اسم المنتج</th>
                    <th className="py-2.5 px-3 text-center">الكمية</th>
                    <th className="py-2.5 px-3 text-center">المرتجع</th>
                    <th className="py-2.5 px-3 text-left">السعر</th>
                    <th className="py-2.5 px-3 text-left">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedInvoice.items.map((item) => {
                    const returnedQty =
                      getReturnedMapForInvoice(selectedInvoice.id)[
                        item.productId
                      ] || 0;
                    return (
                      <tr key={item.productId}>
                        <td className="py-2.5 px-3 font-mono-num text-xs text-slate-500">
                          {item.code}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {item.name}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono-num">
                          {item.quantity}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono-num text-amber-700">
                          {returnedQty > 0 ? returnedQty : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono-num">
                          {formatCurrency(item.unitPrice, currency)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono-num font-semibold">
                          {formatCurrency(item.lineTotal, currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>المجموع الفرعي:</span>
                  <span className="font-mono-num">
                    {formatCurrency(selectedInvoice.subtotal, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>الخصم:</span>
                  <span className="font-mono-num">
                    {formatCurrency(selectedInvoice.discount, currency)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                  <span>الإجمالي النهائي:</span>
                  <span className="font-mono-num text-teal-800">
                    {formatCurrency(selectedInvoice.total, currency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  const id = selectedInvoice.id;
                  setSelectedInvoice(null);
                  onStartReturnFromInvoice(id);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تسجيل مرتجع من الفاتورة</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={() => handleDownloadPdf(selectedInvoice)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>تنزيل PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportInvoiceToExcel(selectedInvoice, currency)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>تنزيل Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPrintInvoice(selectedInvoice)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
