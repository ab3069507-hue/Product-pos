import { Invoice, PrintBarcodeRequest } from '../types/store';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import { BarcodeSvg } from './BarcodeSvg';

interface PrintPortalProps {
  barcodeRequest: PrintBarcodeRequest | null;
  invoiceToPrint: Invoice | null;
  currency: string;
}

export function PrintPortal({
  barcodeRequest,
  invoiceToPrint,
  currency,
}: PrintPortalProps) {
  if (barcodeRequest && barcodeRequest.items.length > 0) {
    const expandedLabels = barcodeRequest.items.flatMap(({ product, copies }) =>
      Array.from({ length: Math.max(1, Math.min(copies, 100)) }, (_, idx) => ({
        key: `${product.id}-${idx}`,
        product,
      }))
    );

    return (
      <div id="print-root" dir="rtl" className="p-4 bg-white text-black">
        <div className="grid grid-cols-3 gap-3">
          {expandedLabels.map(({ key, product }) => (
            <div
              key={key}
              className="print-label-card border border-slate-300 rounded-md p-2.5 flex flex-col items-center justify-between text-center bg-white"
            >
              <div className="w-full text-xs font-bold text-slate-900 truncate">
                {product.name}
              </div>
              <div className="w-full flex items-center justify-between text-[10px] text-slate-600 mt-0.5 px-1">
                <span className="font-mono-num">{product.code}</span>
                <span className="font-bold text-slate-900 font-mono-num">
                  {formatCurrency(product.sellingPrice, currency)}
                </span>
              </div>
              <div className="mt-1 flex justify-center w-full overflow-hidden">
                <BarcodeSvg
                  value={product.barcode}
                  height={36}
                  width={1.35}
                  fontSize={10}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (invoiceToPrint) {
    return (
      <div id="print-root" dir="rtl" className="p-8 bg-white text-black max-w-3xl mx-auto">
        <div className="border-b-2 border-slate-900 pb-4 mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">فاتورة مبيعات</h1>
            <p className="text-sm text-slate-600 mt-1">الميزان لإدارة المبيعات والمخزون</p>
          </div>
          <div className="text-left">
            <div className="text-base font-bold font-mono-num text-slate-900">
              {invoiceToPrint.invoiceNumber}
            </div>
            <div className="text-xs text-slate-600 mt-1">
              {formatDateTime(invoiceToPrint.createdAt)}
            </div>
          </div>
        </div>

        <div className="mb-6 flex justify-between text-sm bg-slate-50 border border-slate-200 p-3 rounded">
          <div>
            <span className="text-slate-500">العميل: </span>
            <span className="font-semibold text-slate-900">
              {invoiceToPrint.customerName}
            </span>
          </div>
          <div>
            <span className="text-slate-500">عدد الأصناف: </span>
            <span className="font-semibold font-mono-num text-slate-900">
              {invoiceToPrint.items.length}
            </span>
          </div>
        </div>

        <table className="w-full text-sm border-collapse mb-6">
          <thead>
            <tr className="bg-slate-900 text-white">
              <th className="py-2 px-3 text-right">#</th>
              <th className="py-2 px-3 text-right">الكود</th>
              <th className="py-2 px-3 text-right">المنتج</th>
              <th className="py-2 px-3 text-center">الكمية</th>
              <th className="py-2 px-3 text-left">السعر</th>
              <th className="py-2 px-3 text-left">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            {invoiceToPrint.items.map((item, i) => (
              <tr key={item.productId} className="border-b border-slate-200">
                <td className="py-2 px-3 font-mono-num">{i + 1}</td>
                <td className="py-2 px-3 font-mono-num text-xs">{item.code}</td>
                <td className="py-2 px-3 font-medium">{item.name}</td>
                <td className="py-2 px-3 text-center font-mono-num">{item.quantity}</td>
                <td className="py-2 px-3 text-left font-mono-num">
                  {item.unitPrice.toFixed(2)}
                </td>
                <td className="py-2 px-3 text-left font-semibold font-mono-num">
                  {item.lineTotal.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-72 border border-slate-300 rounded p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">المجموع الفرعي:</span>
              <span className="font-mono-num">
                {formatCurrency(invoiceToPrint.subtotal, currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">الخصم:</span>
              <span className="font-mono-num">
                {formatCurrency(invoiceToPrint.discount, currency)}
              </span>
            </div>
            <div className="border-t border-slate-200 pt-2 flex justify-between text-base font-bold">
              <span>الإجمالي النهائي:</span>
              <span className="font-mono-num">
                {formatCurrency(invoiceToPrint.total, currency)}
              </span>
            </div>
            {(() => {
              const paid = invoiceToPrint.paidAmount ?? invoiceToPrint.total;
              const rem =
                invoiceToPrint.remainingAmount ??
                Number((invoiceToPrint.total - paid).toFixed(2));
              const remLabel =
                rem < 0
                  ? 'الباقي للعميل:'
                  : rem > 0
                  ? 'المتبقي على العميل:'
                  : 'المتبقي:';
              return (
                <>
                  <div className="flex justify-between text-slate-700 pt-1">
                    <span>المدفوع:</span>
                    <span className="font-mono-num font-semibold">
                      {formatCurrency(paid, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-700">
                    <span>{remLabel}</span>
                    <span className="font-mono-num font-semibold">
                      {formatCurrency(Math.abs(rem), currency)}
                    </span>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </div>
    );
  }

  return <div id="print-root" />;
}
