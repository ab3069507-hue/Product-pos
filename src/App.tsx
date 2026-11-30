import { useState, useEffect, useMemo } from 'react';
import { Menu, ShoppingCart } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ActivePage, Invoice, PrintBarcodeRequest, Product } from './types/store';
import { useStore } from './hooks/useStore';
import { Sidebar } from './components/Sidebar';
import { HomePage } from './components/HomePage';
import { ProductsPage } from './components/ProductsPage';
import { WarehousesPage } from './components/WarehousesPage';
import { UnitsPage } from './components/UnitsPage';
import { PosPage } from './components/PosPage';
import { InvoicesPage } from './components/InvoicesPage';
import { ReturnsPage } from './components/ReturnsPage';
import { TreasuryPage } from './components/TreasuryPage';
import { PrintPortal } from './components/PrintPortal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const {
    products,
    categories,
    units,
    warehouses,
    transfers,
    invoices,
    returns,
    treasury,
    currency,
    setCurrency,
    treasurySummary,
    addCategory,
    updateCategory,
    deleteCategory,
    addUnit,
    updateUnit,
    deleteUnit,
    seedCommonUnits,
    addWarehouse,
    updateWarehouse,
    deleteWarehouse,
    distributeWarehouseStock,
    distributeAllUnassignedToWarehouse,
    transferBetweenWarehouses,
    addProduct,
    updateProduct,
    deleteProduct,
    purchaseProductStock,
    completeSale,
    getReturnedMapForInvoice,
    createReturn,
    addTreasuryEntry,
    deleteTreasuryEntry,
    resetAllData,
  } = useStore();

  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [returnTargetInvoiceId, setReturnTargetInvoiceId] = useState<string | null>(
    null
  );
  const [barcodePrintRequest, setBarcodePrintRequest] =
    useState<PrintBarcodeRequest | null>(null);
  const [invoiceToPrint, setInvoiceToPrint] = useState<Invoice | null>(null);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= 5).length,
    [products]
  );

  const handlePrintBarcodes = (
    items: Array<{ product: Product; copies: number }>
  ) => {
    if (items.length === 0) return;
    setInvoiceToPrint(null);
    setBarcodePrintRequest({ items, triggerId: Date.now() });
  };

  const handlePrintInvoice = (invoice: Invoice) => {
    setBarcodePrintRequest(null);
    setInvoiceToPrint(invoice);
  };

  const handleStartReturnFromInvoice = (invoiceId: string) => {
    setReturnTargetInvoiceId(invoiceId);
    setActivePage('returns');
  };

  useEffect(() => {
    if (!barcodePrintRequest && !invoiceToPrint) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [barcodePrintRequest, invoiceToPrint]);

  const pageMeta: Record<ActivePage, { title: string; subtitle: string }> = {
    home: {
      title: 'الصفحة الرئيسية',
      subtitle: 'نظرة شاملة على الخزنة والمبيعات وملخص المشتريات والمرتجعات',
    },
    pos: {
      title: 'نقطة البيع',
      subtitle: 'مسح الباركود، تصفية الأقسام، وإصدار الفواتير وتنزيلها PDF وExcel',
    },
    products: {
      title: 'المنتجات والأقسام والمخزون',
      subtitle: 'إدارة الأقسام والأصناف ووحدات القياس وطباعة الباركود والشراء من الخزنة',
    },
    warehouses: {
      title: 'المخازن والتحويلات',
      subtitle: 'إدارة المخازن وتوزيع البضاعة عليها والتحويل بين المخازن ومتابعة الأرصدة',
    },
    units: {
      title: 'وحدات القياس',
      subtitle: 'إدارة وحدات البيع والوزن والطول وربطها بصفحة المنتجات ونقطة البيع',
    },
    invoices: {
      title: 'الفواتير',
      subtitle: 'سجل فواتير المبيعات بالكامل مع تفاصيل الأصناف والتنزيل والاسترجاع',
    },
    returns: {
      title: 'المرتجعات',
      subtitle: 'تسجيل مرتجعات الفواتير مع إرجاع الكميات للمخزون وخصم الاسترداد من الخزنة تلقائياً',
    },
    treasury: {
      title: 'الخزنة (المستلم والمصروفات)',
      subtitle: 'متابعة السيولة النقدية وحركات المبيعات والمشتريات والمرتجعات والمصروفات',
    },
  };

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('ar-EG', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    []
  );

  return (
    <>
      <div
        id="app-shell"
        className="min-h-screen flex bg-[#F4F6F8] text-slate-900"
      >
        {/* Executive RTL Sidebar */}
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          treasuryBalance={treasurySummary.balance}
          currency={currency}
          lowStockCount={lowStockCount}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Contextual Header */}
          <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                className="lg:hidden p-2 -mr-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                aria-label="فتح القائمة"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2 text-sm min-w-0">
                <button
                  type="button"
                  onClick={() => setActivePage('home')}
                  className="text-slate-400 hover:text-slate-700 font-medium whitespace-nowrap hidden sm:inline"
                >
                  الميزان
                </button>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <span className="font-bold text-slate-900 truncate">
                  {pageMeta[activePage].title}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
                {todayFormatted}
              </span>

              <PWAInstallButton />

              {activePage !== 'pos' && (
                <button
                  type="button"
                  onClick={() => setActivePage('pos')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>نقطة البيع</span>
                </button>
              )}
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {/* Page Heading & Contextual Controls */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                  {pageMeta[activePage].title}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {pageMeta[activePage].subtitle}
                </p>
              </div>

              {activePage === 'treasury' && (
                <div className="flex items-center gap-2 shrink-0">
                  <label
                    htmlFor="currency-select"
                    className="text-xs font-medium text-slate-600"
                  >
                    العملة:
                  </label>
                  <select
                    id="currency-select"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="ج.م">جنيه مصري (ج.م)</option>
                    <option value="ر.س">ريال سعودي (ر.س)</option>
                    <option value="د.إ">درهم إماراتي (د.إ)</option>
                    <option value="د.ك">دينار كويتي (د.ك)</option>
                    <option value="$">دولار ($)</option>
                  </select>
                </div>
              )}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              >
                {activePage === 'home' && (
                  <HomePage
                    products={products}
                    categories={categories}
                    units={units}
                    warehouses={warehouses}
                    transfers={transfers}
                    invoices={invoices}
                    returns={returns}
                    treasury={treasury}
                    treasurySummary={treasurySummary}
                    currency={currency}
                    onNavigate={setActivePage}
                  />
                )}

                {activePage === 'pos' && (
                  <PosPage
                    products={products}
                    categories={categories}
                    units={units}
                    warehouses={warehouses}
                    invoices={invoices}
                    currency={currency}
                    onCompleteSale={completeSale}
                    onPrintInvoice={handlePrintInvoice}
                  />
                )}

                {activePage === 'products' && (
                  <ProductsPage
                    products={products}
                    categories={categories}
                    units={units}
                    warehouses={warehouses}
                    currency={currency}
                    treasuryBalance={treasurySummary.balance}
                    onAddProduct={addProduct}
                    onUpdateProduct={updateProduct}
                    onDeleteProduct={deleteProduct}
                    onPurchaseProduct={purchaseProductStock}
                    onAddCategory={addCategory}
                    onUpdateCategory={updateCategory}
                    onDeleteCategory={deleteCategory}
                    onPrintBarcodes={handlePrintBarcodes}
                    onGoToUnitsPage={() => setActivePage('units')}
                    onGoToWarehousesPage={() => setActivePage('warehouses')}
                  />
                )}

                {activePage === 'warehouses' && (
                  <WarehousesPage
                    warehouses={warehouses}
                    transfers={transfers}
                    products={products}
                    categories={categories}
                    units={units}
                    currency={currency}
                    onAddWarehouse={addWarehouse}
                    onUpdateWarehouse={updateWarehouse}
                    onDeleteWarehouse={deleteWarehouse}
                    onDistributeStock={distributeWarehouseStock}
                    onDistributeAllUnassigned={distributeAllUnassignedToWarehouse}
                    onTransferStock={transferBetweenWarehouses}
                  />
                )}

                {activePage === 'units' && (
                  <UnitsPage
                    units={units}
                    products={products}
                    onAddUnit={addUnit}
                    onUpdateUnit={updateUnit}
                    onDeleteUnit={deleteUnit}
                    onSeedCommonUnits={seedCommonUnits}
                  />
                )}

                {activePage === 'invoices' && (
                  <InvoicesPage
                    invoices={invoices}
                    returns={returns}
                    currency={currency}
                    getReturnedMapForInvoice={getReturnedMapForInvoice}
                    onPrintInvoice={handlePrintInvoice}
                    onStartReturnFromInvoice={handleStartReturnFromInvoice}
                  />
                )}

                {activePage === 'returns' && (
                  <ReturnsPage
                    invoices={invoices}
                    returns={returns}
                    currency={currency}
                    treasuryBalance={treasurySummary.balance}
                    preselectedInvoiceId={returnTargetInvoiceId}
                    onClearPreselectedInvoice={() =>
                      setReturnTargetInvoiceId(null)
                    }
                    getReturnedMapForInvoice={getReturnedMapForInvoice}
                    onCreateReturn={createReturn}
                  />
                )}

                {activePage === 'treasury' && (
                  <TreasuryPage
                    transactions={treasury}
                    summary={treasurySummary}
                    currency={currency}
                    onAddEntry={addTreasuryEntry}
                    onDeleteEntry={deleteTreasuryEntry}
                    onResetAllData={resetAllData}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
        <OfflineIndicator />
      </div>

      {/* Print Portal (Hidden on screen, visible during automatic print) */}
      <PrintPortal
        barcodeRequest={barcodePrintRequest}
        invoiceToPrint={invoiceToPrint}
        currency={currency}
      />
    </>
  );
}
