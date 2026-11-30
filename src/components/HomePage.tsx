import { useMemo } from 'react';
import {
  ShoppingCart,
  Package,
  Warehouse as WarehouseIcon,
  Ruler,
  Receipt,
  RotateCcw,
  Wallet,
  ArrowLeft,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import {
  ActivePage,
  Invoice,
  Product,
  ProductCategory,
  SaleReturn,
  TreasuryTransaction,
  UnitOfMeasure,
  Warehouse,
  WarehouseTransfer,
} from '../types/store';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

interface HomePageProps {
  products: Product[];
  categories: ProductCategory[];
  units: UnitOfMeasure[];
  warehouses: Warehouse[];
  transfers: WarehouseTransfer[];
  invoices: Invoice[];
  returns: SaleReturn[];
  treasury: TreasuryTransaction[];
  treasurySummary: {
    totalIn: number;
    totalOut: number;
    balance: number;
  };
  currency: string;
  onNavigate: (page: ActivePage) => void;
}

export function HomePage({
  products,
  categories,
  units,
  warehouses,
  transfers,
  invoices,
  returns,
  treasury,
  treasurySummary,
  currency,
  onNavigate,
}: HomePageProps) {
  const salesStats = useMemo(() => {
    const grossSales = invoices.reduce((sum, inv) => sum + inv.total, 0);
    return {
      count: invoices.length,
      grossSales,
    };
  }, [invoices]);

  const purchaseStats = useMemo(() => {
    const purchaseTxs = treasury.filter((t) => t.type === 'product_purchase');
    const totalAmount = purchaseTxs.reduce((sum, t) => sum + t.amount, 0);
    const totalUnits = purchaseTxs.reduce(
      (sum, t) => sum + (t.quantity || 0),
      0
    );
    return {
      count: purchaseTxs.length,
      totalAmount,
      totalUnits,
      recent: purchaseTxs.slice(0, 5),
    };
  }, [treasury]);

  const returnStats = useMemo(() => {
    const totalRefund = returns.reduce((sum, r) => sum + r.totalRefund, 0);
    const totalUnits = returns.reduce(
      (sum, r) => sum + r.items.reduce((s, it) => s + it.quantity, 0),
      0
    );
    return {
      count: returns.length,
      totalRefund,
      totalUnits,
      recent: returns.slice(0, 5),
    };
  }, [returns]);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= 5),
    [products]
  );

  // Build real 7-day cashflow breakdown from treasury transactions
  const dailyCashflow = useMemo(() => {
    const days: Array<{
      key: string;
      label: string;
      inflow: number;
      outflow: number;
    }> = [];
    const now = new Date();

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now);
      d.setDate(now.getDate() - offset);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('ar-EG', {
        weekday: 'short',
        day: 'numeric',
      });
      days.push({ key, label, inflow: 0, outflow: 0 });
    }

    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const tx of treasury) {
      const key = tx.createdAt.slice(0, 10);
      const bucket = dayMap.get(key);
      if (!bucket) continue;
      if (tx.direction === 'in') {
        bucket.inflow += tx.amount;
      } else {
        bucket.outflow += tx.amount;
      }
    }

    const maxVal = Math.max(
      1,
      ...days.map((d) => Math.max(d.inflow, d.outflow))
    );

    return { days, maxVal, hasData: treasury.length > 0 };
  }, [treasury]);

  const shortcuts: Array<{
    page: ActivePage;
    title: string;
    subtitle: string;
    stat: string;
    icon: typeof ShoppingCart;
    featured?: boolean;
  }> = [
    {
      page: 'pos',
      title: 'نقطة البيع',
      subtitle: 'مسح الباركود التلقائي وإصدار الفواتير وتنزيل PDF وExcel',
      stat: `${formatNumber(products.filter((p) => p.stock > 0).length)} صنف متاح للبيع`,
      icon: ShoppingCart,
      featured: true,
    },
    {
      page: 'products',
      title: 'المنتجات والأقسام',
      subtitle: 'إدارة الأصناف والباركود والشراء المباشر من الخزنة',
      stat: `${formatNumber(products.length)} منتج · ${formatNumber(
        categories.length
      )} قسم`,
      icon: Package,
    },
    {
      page: 'warehouses',
      title: 'المخازن والتحويلات',
      subtitle: 'توزيع البضاعة على المخازن والتحويل بينها ومتابعة الأرصدة',
      stat: `${formatNumber(warehouses.length)} مخزن · ${formatNumber(
        transfers.length
      )} تحويل`,
      icon: WarehouseIcon,
    },
    {
      page: 'units',
      title: 'وحدات القياس',
      subtitle: 'ضبط وحدات العد والوزن والطول وربطها بالمخزون',
      stat: `${formatNumber(units.length)} وحدة قياس`,
      icon: Ruler,
    },
    {
      page: 'invoices',
      title: 'الفواتير',
      subtitle: 'سجل فواتير المبيعات وتفاصيلها وتنزيلها',
      stat: `${formatNumber(invoices.length)} فاتورة`,
      icon: Receipt,
    },
    {
      page: 'returns',
      title: 'المرتجعات',
      subtitle: 'مرتجعات الفواتير واسترجاع المخزون وخصم الخزنة',
      stat: `${formatNumber(returns.length)} مرتجع`,
      icon: RotateCcw,
    },
    {
      page: 'treasury',
      title: 'الخزنة',
      subtitle: 'تسجيل المستلم والمصروفات ومتابعة السيولة',
      stat: formatCurrency(treasurySummary.balance, currency),
      icon: Wallet,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              رصيد الخزنة الحالي
            </span>
            <span className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div
            className={`mt-3 text-2xl font-bold font-mono-num tracking-tight ${
              treasurySummary.balance < 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {formatCurrency(treasurySummary.balance, currency)}
          </div>
          <div className="mt-2 pt-2.5 border-t border-slate-100 text-xs text-slate-500 font-mono-num flex items-center justify-between">
            <span>وارد: {formatCurrency(treasurySummary.totalIn, currency)}</span>
            <span>منصرف: {formatCurrency(treasurySummary.totalOut, currency)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              المبيعات والفواتير
            </span>
            <span className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold text-emerald-700 font-mono-num tracking-tight">
            {formatCurrency(salesStats.grossSales, currency)}
          </div>
          <div className="mt-2 pt-2.5 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>{formatNumber(salesStats.count)} فاتورة صادرة</span>
            <span className="font-mono-num font-semibold text-slate-700">
              صافي:{' '}
              {formatCurrency(
                salesStats.grossSales - returnStats.totalRefund,
                currency
              )}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              ملخص المشتريات
            </span>
            <span className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 font-mono-num tracking-tight">
            {formatCurrency(purchaseStats.totalAmount, currency)}
          </div>
          <div className="mt-2 pt-2.5 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>{formatNumber(purchaseStats.count)} عملية شراء</span>
            <span className="font-mono-num font-semibold text-slate-700">
              +{formatNumber(purchaseStats.totalUnits)} للمخزون
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              ملخص المرتجعات
            </span>
            <span className="w-8 h-8 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold text-red-600 font-mono-num tracking-tight">
            {formatCurrency(returnStats.totalRefund, currency)}
          </div>
          <div className="mt-2 pt-2.5 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>{formatNumber(returnStats.count)} مرتجع مسجل</span>
            <span className="font-mono-num font-semibold text-teal-700">
              +{formatNumber(returnStats.totalUnits)} عائد للمخزون
            </span>
          </div>
        </div>
      </div>

      {/* Low Stock Alert Banner */}
      {lowStockProducts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              يوجد{' '}
              <strong className="font-mono-num">
                {formatNumber(lowStockProducts.length)}
              </strong>{' '}
              منتج بكمية منخفضة أو نافذة (5 وحدات فأقل).
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="text-xs font-semibold text-amber-900 hover:underline self-start sm:self-auto whitespace-nowrap"
          >
            مراجعة وشراء المخزون &larr;
          </button>
        </div>
      )}

      {/* Middle Split: 7-Day Cashflow Chart + Quick Shortcuts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* 7-Day Cashflow Chart */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  التدفق النقدي (آخر 7 أيام)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  مقارنة المستلم مقابل المشتريات والمرتجعات والمصروفات
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600 shrink-0">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                  وارد
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" />
                  منصرف
                </span>
              </div>
            </div>
          </div>

          {!dailyCashflow.hasData ? (
            <div className="my-8 py-8 border border-dashed border-slate-200 rounded-lg text-center px-4">
              <p className="text-sm font-medium text-slate-600">
                لا توجد حركات مالية مسجلة بعد
              </p>
              <p className="text-xs text-slate-400 mt-1">
                ستظهر هنا حركة السيولة اليومية فور تسجيل أول عملية بيع أو شراء أو إيداع.
              </p>
            </div>
          ) : (
            <div className="mt-6 pt-2">
              <div className="h-44 flex items-end justify-between gap-2 border-b border-slate-200 pb-2">
                {dailyCashflow.days.map((day) => {
                  const inPct = Math.round(
                    (day.inflow / dailyCashflow.maxVal) * 100
                  );
                  const outPct = Math.round(
                    (day.outflow / dailyCashflow.maxVal) * 100
                  );
                  return (
                    <div
                      key={day.key}
                      className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
                      title={`${day.label} — وارد: ${formatCurrency(
                        day.inflow,
                        currency
                      )} | منصرف: ${formatCurrency(day.outflow, currency)}`}
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-36">
                        <div
                          className="w-3 bg-teal-600 rounded-t-xs transition-all duration-200 group-hover:bg-teal-700"
                          style={{
                            height: `${day.inflow > 0 ? Math.max(6, inPct) : 0}%`,
                          }}
                        />
                        <div
                          className="w-3 bg-slate-300 rounded-t-xs transition-all duration-200 group-hover:bg-red-400"
                          style={{
                            height: `${day.outflow > 0 ? Math.max(6, outPct) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2 pt-2">
                {dailyCashflow.days.map((day) => (
                  <div
                    key={day.key}
                    className="flex-1 text-center text-[11px] text-slate-500 truncate"
                  >
                    {day.label}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              صافي الحركة المسجلة
            </span>
            <button
              type="button"
              onClick={() => onNavigate('treasury')}
              className="font-semibold text-teal-700 hover:text-teal-900"
            >
              فتح كشف الخزنة &larr;
            </button>
          </div>
        </section>

        {/* Quick Shortcuts Grid */}
        <section className="xl:col-span-7 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              اختصارات الوصول السريع
            </h2>
            <span className="text-xs text-slate-500">
              انتقل مباشرة لأي قسم من أقسام النظام
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 flex-1">
            {shortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => onNavigate(item.page)}
                  className={`group text-right bg-white border border-slate-200 hover:border-slate-900 rounded-xl p-4 transition-all duration-150 flex flex-col justify-between gap-3 ${
                    item.featured ? 'sm:col-span-2 lg:col-span-3' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900 flex items-center justify-center transition-colors shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <ArrowLeft className="w-4 h-4 text-slate-300 group-hover:text-slate-900 transition-colors shrink-0" />
                  </div>

                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {item.subtitle}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 text-xs font-semibold font-mono-num text-teal-800">
                    {item.stat}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom 2-Column Activity Summary: Purchases & Returns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Purchases */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-teal-700" />
              <h3 className="text-base font-bold text-slate-900">
                أحدث حركات المشتريات
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap"
            >
              صفحة المنتجات &larr;
            </button>
          </div>

          {purchaseStats.recent.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-600">
                لا توجد عمليات شراء منتجات مسجلة حتى الآن.
              </p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                اضغط على زر «شراء» بجانب أي منتج لتوريد الكمية وخصم تكلفتها من الخزنة تلقائياً.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                الانتقال للمنتجات
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {purchaseStats.recent.map((tx) => (
                <div
                  key={tx.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {tx.description}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <span className="font-mono-num">{tx.reference || '—'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTime(tx.createdAt)}</span>
                    </div>
                  </div>
                  <div className="text-sm font-bold font-mono-num text-red-600 whitespace-nowrap shrink-0">
                    - {formatCurrency(tx.amount, currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Returns */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-600" />
              <h3 className="text-base font-bold text-slate-900">
                أحدث حركات المرتجعات
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('returns')}
              className="text-xs font-semibold text-teal-700 hover:text-teal-900 whitespace-nowrap"
            >
              صفحة المرتجعات &larr;
            </button>
          </div>

          {returnStats.recent.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-600">
                لا توجد عمليات مرتجعات مسجلة حتى الآن.
              </p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                عند تسجيل مرتجع من أي فاتورة تعود الكميات للمخزون ويُخصم الاسترداد من الخزنة تلقائياً.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('returns')}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                فتح صفحة المرتجعات
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {returnStats.recent.map((ret) => {
                const unitsCount = ret.items.reduce(
                  (s, it) => s + it.quantity,
                  0
                );
                return (
                  <div
                    key={ret.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        <span className="font-mono-num font-semibold">
                          {ret.returnNumber}
                        </span>{' '}
                        <span className="text-slate-400">·</span> فاتورة{' '}
                        <span className="font-mono-num">{ret.invoiceNumber}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <span>{ret.customerName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal-700 font-medium font-mono-num">
                          +{unitsCount} للمخزون
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTime(ret.createdAt)}</span>
                      </div>
                    </div>
                    <div className="text-sm font-bold font-mono-num text-red-600 whitespace-nowrap shrink-0">
                      - {formatCurrency(ret.totalRefund, currency)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
