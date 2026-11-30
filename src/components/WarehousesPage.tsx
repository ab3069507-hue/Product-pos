import React, { useState, useMemo, useEffect } from 'react';
import {
  Warehouse as WarehouseIcon,
  Plus,
  ArrowLeftRight,
  Boxes,
  Pencil,
  Trash2,
  Check,
  X,
  Search,
  Star,
  Eye,
  Package,
  MapPin,
  UserCheck,
  ArrowRightLeft,
} from 'lucide-react';
import {
  Product,
  ProductCategory,
  UnitOfMeasure,
  Warehouse,
  WarehouseTransfer,
} from '../types/store';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getProductAllocatedStock,
  getProductUnassignedStock,
  getProductWarehouseStock,
} from '../utils/formatters';

interface WarehousesPageProps {
  warehouses: Warehouse[];
  transfers: WarehouseTransfer[];
  products: Product[];
  categories: ProductCategory[];
  units: UnitOfMeasure[];
  currency: string;
  onAddWarehouse: (
    name: string,
    location?: string,
    manager?: string,
    isDefault?: boolean
  ) => Warehouse;
  onUpdateWarehouse: (
    id: string,
    updates: {
      name?: string;
      location?: string;
      manager?: string;
      isDefault?: boolean;
    }
  ) => void;
  onDeleteWarehouse: (id: string) => void;
  onDistributeStock: (
    allocations: Array<{
      productId: string;
      warehouseStocks: Record<string, number>;
    }>
  ) => void;
  onDistributeAllUnassigned: (warehouseId: string) => number;
  onTransferStock: (
    fromWarehouseId: string,
    toWarehouseId: string,
    items: Array<{ productId: string; quantity: number }>,
    notes?: string
  ) => WarehouseTransfer | null;
}

type WarehouseTab = 'overview' | 'distribute' | 'transfer';

export function WarehousesPage({
  warehouses,
  transfers,
  products,
  categories,
  units,
  currency,
  onAddWarehouse,
  onUpdateWarehouse,
  onDeleteWarehouse,
  onDistributeStock,
  onDistributeAllUnassigned,
  onTransferStock,
}: WarehousesPageProps) {
  const [activeTab, setActiveTab] = useState<WarehouseTab>('overview');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Add / Edit Warehouse Modal
  const [isWhModalOpen, setIsWhModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<Warehouse | null>(null);
  const [whName, setWhName] = useState('');
  const [whLocation, setWhLocation] = useState('');
  const [whManager, setWhManager] = useState('');
  const [whIsDefault, setWhIsDefault] = useState(false);

  // Selected warehouse for inventory inspection
  const [inspectWarehouseId, setInspectWarehouseId] = useState<string>('');

  // Distribution grid state: productId -> { warehouseId -> number }
  const [distDraft, setDistDraft] = useState<
    Record<string, Record<string, number>>
  >({});
  const [distSearch, setDistSearch] = useState('');
  const [distOnlyUnassigned, setDistOnlyUnassigned] = useState(false);
  const [bulkTargetWhId, setBulkTargetWhId] = useState<string>('');

  // Transfer builder state
  const [fromWhId, setFromWhId] = useState<string>('');
  const [toWhId, setToWhId] = useState<string>('');
  const [transferNotes, setTransferNotes] = useState('');
  const [transferSearch, setTransferSearch] = useState('');
  const [transferQtys, setTransferQtys] = useState<Record<string, number>>({});
  const [transferHistorySearch, setTransferHistorySearch] = useState('');
  const [viewingTransfer, setViewingTransfer] =
    useState<WarehouseTransfer | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const unitMap = useMemo(() => {
    const map: Record<string, UnitOfMeasure> = {};
    for (const u of units) map[u.id] = u;
    return map;
  }, [units]);

  const categoryMap = useMemo(() => {
    const map: Record<string, ProductCategory> = {};
    for (const c of categories) map[c.id] = c;
    return map;
  }, [categories]);

  // Keep default selections synced when warehouses change
  useEffect(() => {
    if (warehouses.length === 0) {
      setInspectWarehouseId('');
      setBulkTargetWhId('');
      setFromWhId('');
      setToWhId('');
      return;
    }
    const defaultWh = warehouses.find((w) => w.isDefault) || warehouses[0];
    if (!inspectWarehouseId || !warehouses.some((w) => w.id === inspectWarehouseId)) {
      setInspectWarehouseId(defaultWh.id);
    }
    if (!bulkTargetWhId || !warehouses.some((w) => w.id === bulkTargetWhId)) {
      setBulkTargetWhId(defaultWh.id);
    }
    if (!fromWhId || !warehouses.some((w) => w.id === fromWhId)) {
      setFromWhId(defaultWh.id);
    }
    if (
      warehouses.length >= 2 &&
      (!toWhId || toWhId === fromWhId || !warehouses.some((w) => w.id === toWhId))
    ) {
      const other = warehouses.find((w) => w.id !== (fromWhId || defaultWh.id));
      if (other) setToWhId(other.id);
    }
  }, [warehouses, inspectWarehouseId, bulkTargetWhId, fromWhId, toWhId]);

  // Sync distribution draft whenever products or warehouses change or tab switches to distribute
  const resetDistDraftFromProducts = () => {
    const next: Record<string, Record<string, number>> = {};
    for (const prod of products) {
      const row: Record<string, number> = {};
      for (const wh of warehouses) {
        row[wh.id] = getProductWarehouseStock(prod, wh.id);
      }
      next[prod.id] = row;
    }
    setDistDraft(next);
  };

  useEffect(() => {
    resetDistDraftFromProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, warehouses]);

  // Overall KPI metrics
  const metrics = useMemo(() => {
    let totalStockUnits = 0;
    let allocatedUnits = 0;
    let unassignedUnits = 0;
    for (const p of products) {
      totalStockUnits += p.stock;
      allocatedUnits += getProductAllocatedStock(p);
      unassignedUnits += getProductUnassignedStock(p);
    }
    return {
      totalWarehouses: warehouses.length,
      totalStockUnits: Number(totalStockUnits.toFixed(3)),
      allocatedUnits: Number(allocatedUnits.toFixed(3)),
      unassignedUnits: Number(unassignedUnits.toFixed(3)),
      totalTransfers: transfers.length,
    };
  }, [warehouses, products, transfers]);

  // Per-warehouse summary stats
  const warehouseStatsMap = useMemo(() => {
    const map: Record<
      string,
      { itemCount: number; totalUnits: number; totalCostValue: number }
    > = {};
    for (const wh of warehouses) {
      map[wh.id] = { itemCount: 0, totalUnits: 0, totalCostValue: 0 };
    }
    for (const prod of products) {
      for (const wh of warehouses) {
        const qty = getProductWarehouseStock(prod, wh.id);
        if (qty > 0) {
          map[wh.id].itemCount += 1;
          map[wh.id].totalUnits = Number((map[wh.id].totalUnits + qty).toFixed(3));
          map[wh.id].totalCostValue += qty * prod.purchasePrice;
        }
      }
    }
    return map;
  }, [warehouses, products]);

  // Inspected warehouse inventory rows
  const inspectedProducts = useMemo(() => {
    if (!inspectWarehouseId) return [];
    return products
      .map((p) => ({
        product: p,
        qty: getProductWarehouseStock(p, inspectWarehouseId),
      }))
      .filter((row) => row.qty > 0);
  }, [products, inspectWarehouseId]);

  const openAddWhModal = () => {
    setEditingWh(null);
    setWhName('');
    setWhLocation('');
    setWhManager('');
    setWhIsDefault(warehouses.length === 0);
    setIsWhModalOpen(true);
  };

  const openEditWhModal = (wh: Warehouse) => {
    setEditingWh(wh);
    setWhName(wh.name);
    setWhLocation(wh.location || '');
    setWhManager(wh.manager || '');
    setWhIsDefault(!!wh.isDefault);
    setIsWhModalOpen(true);
  };

  const handleSaveWarehouse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whName.trim()) return;
    if (editingWh) {
      onUpdateWarehouse(editingWh.id, {
        name: whName,
        location: whLocation,
        manager: whManager,
        isDefault: whIsDefault,
      });
      showToast(`تم تحديث بيانات المخزن "${whName.trim()}".`);
    } else {
      const created = onAddWarehouse(whName, whLocation, whManager, whIsDefault);
      setInspectWarehouseId(created.id);
      showToast(`تمت إضافة المخزن "${created.name}" بنجاح.`);
    }
    setIsWhModalOpen(false);
  };

  const handleSeedDefaultWarehouses = () => {
    const main = onAddWarehouse('المخزن الرئيسي', 'المقر الرئيسي', '', true);
    onAddWarehouse('مخزن الفرع', 'الفرع الثاني', '', false);
    setInspectWarehouseId(main.id);
    showToast('تم إنشاء "المخزن الرئيسي" و"مخزن الفرع" بنجاح.');
  };

  const handleDistributeAllToWh = (warehouseId: string) => {
    const wh = warehouses.find((w) => w.id === warehouseId);
    if (!wh) return;
    const count = onDistributeAllUnassigned(warehouseId);
    if (count === 0) {
      showToast('لا توجد كميات غير موزعة حالياً.');
    } else {
      showToast(`تم توزيع كل الكميات غير الموزعة (${count} منتج) على "${wh.name}".`);
    }
  };

  // Filtered products for Distribution tab
  const distFilteredProducts = useMemo(() => {
    const q = distSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (distOnlyUnassigned) {
        const draftRow = distDraft[p.id] || {};
        const sum = Object.values(draftRow).reduce((a, b) => a + (b || 0), 0);
        if (Math.abs(p.stock - sum) <= 0.001) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q)
      );
    });
  }, [products, distSearch, distOnlyUnassigned, distDraft]);

  const distValidation = useMemo(() => {
    let hasError = false;
    let changedCount = 0;
    for (const p of products) {
      const row = distDraft[p.id] || {};
      const sum = Number(
        Object.values(row)
          .reduce((a, b) => a + (Number.isFinite(b) && b > 0 ? b : 0), 0)
          .toFixed(3)
      );
      if (sum > p.stock + 0.001) {
        hasError = true;
      }
      const isDifferent = warehouses.some(
        (wh) => Math.abs((row[wh.id] || 0) - getProductWarehouseStock(p, wh.id)) > 0.001
      );
      if (isDifferent) changedCount += 1;
    }
    return { hasError, changedCount };
  }, [products, warehouses, distDraft]);

  const handleDistCellChange = (
    productId: string,
    warehouseId: string,
    rawValue: string,
    allowDecimals: boolean
  ) => {
    const parsed = allowDecimals
      ? parseFloat(rawValue || '0')
      : parseInt(rawValue || '0', 10);
    const val = Number.isNaN(parsed) || parsed < 0 ? 0 : Number(parsed.toFixed(3));
    setDistDraft((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] || {}),
        [warehouseId]: val,
      },
    }));
  };

  const handleFillRemainingInRow = (product: Product, targetWhId: string) => {
    const row = distDraft[product.id] || {};
    const otherSum = Object.entries(row).reduce(
      (sum, [whId, qty]) => (whId === targetWhId ? sum : sum + (qty || 0)),
      0
    );
    const remaining = Math.max(0, Number((product.stock - otherSum).toFixed(3)));
    setDistDraft((prev) => ({
      ...prev,
      [product.id]: {
        ...row,
        [targetWhId]: remaining,
      },
    }));
  };

  const handleSaveDistribution = () => {
    if (distValidation.hasError) return;
    const allocations = products.map((p) => ({
      productId: p.id,
      warehouseStocks: distDraft[p.id] || {},
    }));
    onDistributeStock(allocations);
    showToast('تم حفظ توزيع البضاعة على المخازن بنجاح.');
  };

  // Transfer tab helpers
  const sourceProducts = useMemo(() => {
    if (!fromWhId) return [];
    const q = transferSearch.trim().toLowerCase();
    return products
      .map((p) => ({
        product: p,
        sourceQty: getProductWarehouseStock(p, fromWhId),
        destQty: toWhId ? getProductWarehouseStock(p, toWhId) : 0,
      }))
      .filter((row) => {
        if (row.sourceQty <= 0) return false;
        if (!q) return true;
        return (
          row.product.name.toLowerCase().includes(q) ||
          row.product.code.toLowerCase().includes(q) ||
          row.product.barcode.toLowerCase().includes(q)
        );
      });
  }, [products, fromWhId, toWhId, transferSearch]);

  const transferSummary = useMemo(() => {
    let lines = 0;
    let totalUnits = 0;
    for (const [prodId, qty] of Object.entries(transferQtys)) {
      if (qty > 0 && products.some((p) => p.id === prodId)) {
        lines += 1;
        totalUnits += qty;
      }
    }
    return { lines, totalUnits: Number(totalUnits.toFixed(3)) };
  }, [transferQtys, products]);

  const handleSwapWarehouses = () => {
    const prevFrom = fromWhId;
    const prevTo = toWhId;
    setFromWhId(prevTo);
    setToWhId(prevFrom);
    setTransferQtys({});
  };

  const handleFillAllTransferSource = () => {
    const next: Record<string, number> = {};
    for (const row of sourceProducts) {
      next[row.product.id] = row.sourceQty;
    }
    setTransferQtys(next);
  };

  const handleConfirmTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromWhId || !toWhId || fromWhId === toWhId) return;
    const items = Object.entries(transferQtys)
      .filter(([, qty]) => qty > 0)
      .map(([productId, quantity]) => ({ productId, quantity }));
    if (items.length === 0) return;

    const created = onTransferStock(fromWhId, toWhId, items, transferNotes);
    if (created) {
      showToast(
        `تم تنفيذ إذن التحويل ${created.transferNumber} من "${created.fromWarehouseName}" إلى "${created.toWarehouseName}".`
      );
      setTransferQtys({});
      setTransferNotes('');
    }
  };

  const filteredTransfers = useMemo(() => {
    const q = transferHistorySearch.trim().toLowerCase();
    if (!q) return transfers;
    return transfers.filter(
      (t) =>
        t.transferNumber.toLowerCase().includes(q) ||
        t.fromWarehouseName.toLowerCase().includes(q) ||
        t.toWarehouseName.toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q) ||
        t.items.some((it) => it.name.toLowerCase().includes(q))
    );
  }, [transfers, transferHistorySearch]);

  const inspectedWarehouse = warehouses.find((w) => w.id === inspectWarehouseId);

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
            aria-label="إغلاق التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">عدد المخازن</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatNumber(metrics.totalWarehouses)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            البضاعة الموزعة على المخازن
          </div>
          <div className="mt-1.5 text-2xl font-bold text-teal-700 font-mono-num">
            {formatNumber(metrics.allocatedUnits)}{' '}
            <span className="text-xs font-normal text-slate-500">
              من {formatNumber(metrics.totalStockUnits)}
            </span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            بضاعة غير موزعة بعد
          </div>
          <div
            className={`mt-1.5 text-2xl font-bold font-mono-num ${
              metrics.unassignedUnits > 0 ? 'text-amber-600' : 'text-emerald-700'
            }`}
          >
            {formatNumber(metrics.unassignedUnits)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            عمليات التحويل المسجلة
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatNumber(metrics.totalTransfers)}
          </div>
        </div>
      </div>

      {/* Mode Tabs + Primary Actions */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <WarehouseIcon className="w-3.5 h-3.5 text-teal-700" />
            <span>المخازن والأرصدة ({formatNumber(warehouses.length)})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('distribute')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'distribute'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Boxes className="w-3.5 h-3.5 text-teal-700" />
            <span>توزيع البضاعة على المخازن</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('transfer')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'transfer'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-teal-700" />
            <span>التحويل بين المخازن ({formatNumber(transfers.length)})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={openAddWhModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>إضافة مخزن جديد</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW & PER-WAREHOUSE INVENTORY */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Unassigned stock banner */}
          {warehouses.length > 0 && metrics.unassignedUnits > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-amber-900">
                يوجد{' '}
                <strong className="font-mono-num">
                  {formatNumber(metrics.unassignedUnits)}
                </strong>{' '}
                وحدة من البضاعة غير موزعة على المخازن بعد. يمكنك توزيعها يدوياً على المخازن أو إرسالها دفعة واحدة.
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('distribute')}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
                >
                  توزيع البضاعة على المخازن
                </button>
              </div>
            </div>
          )}

          {warehouses.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <WarehouseIcon className="w-11 h-11 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-900">
                لا توجد مخازن مسجلة حتى الآن
              </h3>
              <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
                أنشئ مخازنك الآن لتتمكن من توزيع كل البضاعة عليها والتحويل بينها ومتابعة رصيد كل مخزن بدقة.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openAddWhModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة مخزن جديد</span>
                </button>
                <button
                  type="button"
                  onClick={handleSeedDefaultWarehouses}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  <WarehouseIcon className="w-4 h-4 text-teal-700" />
                  <span>إنشاء مخزنين افتراضيين (رئيسي + فرع)</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Warehouses Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {warehouses.map((wh) => {
                  const stats = warehouseStatsMap[wh.id] || {
                    itemCount: 0,
                    totalUnits: 0,
                    totalCostValue: 0,
                  };
                  const isSelected = inspectWarehouseId === wh.id;

                  return (
                    <div
                      key={wh.id}
                      className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                        isSelected
                          ? 'border-teal-600 ring-1 ring-teal-600'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-base font-bold text-slate-900 truncate">
                                {wh.name}
                              </h3>
                              {wh.isDefault && (
                                <span className="text-xs font-semibold text-teal-700">
                                  · افتراضي
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
                              {wh.location && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-slate-400" />
                                  {wh.location}
                                </span>
                              )}
                              {wh.manager && (
                                <span className="inline-flex items-center gap-1">
                                  <UserCheck className="w-3 h-3 text-slate-400" />
                                  {wh.manager}
                                </span>
                              )}
                              {!wh.location && !wh.manager && (
                                <span>مخزن بضاعة</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {!wh.isDefault && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateWarehouse(wh.id, { isDefault: true })
                                }
                                title="تعيين كمخزن افتراضي"
                                className="p-1.5 text-slate-400 hover:text-amber-500 rounded-md hover:bg-slate-50"
                              >
                                <Star className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditWhModal(wh)}
                              title="تعديل المخزن"
                              className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-100"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteWarehouse(wh.id);
                                showToast(`تم حذف المخزن "${wh.name}".`);
                              }}
                              title="حذف المخزن"
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-100 rounded-lg p-3 text-center">
                          <div>
                            <div className="text-[11px] text-slate-500">الأصناف</div>
                            <div className="text-sm font-bold font-mono-num text-slate-900 mt-0.5">
                              {formatNumber(stats.itemCount)}
                            </div>
                          </div>
                          <div className="border-x border-slate-200 px-1">
                            <div className="text-[11px] text-slate-500">الكميات</div>
                            <div className="text-sm font-bold font-mono-num text-teal-700 mt-0.5">
                              {formatNumber(stats.totalUnits)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">القيمة</div>
                            <div className="text-xs font-bold font-mono-num text-slate-900 mt-1 truncate">
                              {formatCurrency(stats.totalCostValue, currency)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setInspectWarehouseId(wh.id)}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                            isSelected
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>جرد المخزن</span>
                        </button>

                        {metrics.unassignedUnits > 0 && (
                          <button
                            type="button"
                            onClick={() => handleDistributeAllToWh(wh.id)}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg whitespace-nowrap"
                          >
                            <Boxes className="w-3.5 h-3.5" />
                            <span>إضافة غير الموزع</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Inspected Warehouse Inventory Table */}
              {inspectedWarehouse && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        جرد البضاعة داخل: {inspectedWarehouse.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        الأصناف المتوفرة حالياً في هذا المخزن وقيمتها
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {warehouses.length >= 2 && inspectedProducts.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setFromWhId(inspectedWarehouse.id);
                            const other = warehouses.find(
                              (w) => w.id !== inspectedWarehouse.id
                            );
                            if (other) setToWhId(other.id);
                            setActiveTab('transfer');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                          <span>تحويل بضاعة من هذا المخزن</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {inspectedProducts.length === 0 ? (
                    <div className="p-10 text-center">
                      <Package className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-medium text-slate-700">
                        لا توجد بضاعة موزعة داخل "{inspectedWarehouse.name}" حتى الآن.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('distribute')}
                        className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                      >
                        توزيع البضاعة على المخازن
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-right border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                            <th className="py-3 px-4">المنتج والكود</th>
                            <th className="py-3 px-4">القسم</th>
                            <th className="py-3 px-4 text-center">
                              الكمية بالمخزن
                            </th>
                            <th className="py-3 px-4 text-center">
                              إجمالي كل المخازن
                            </th>
                            <th className="py-3 px-4 text-left">قيمة المخزون</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {inspectedProducts.map(({ product, qty }) => {
                            const unitObj = product.unitId
                              ? unitMap[product.unitId]
                              : undefined;
                            const unitName = unitObj ? unitObj.name : 'قطعة';
                            const catName = product.categoryId
                              ? categoryMap[product.categoryId]?.name
                              : '—';
                            return (
                              <tr key={product.id} className="hover:bg-slate-50/70">
                                <td className="py-3 px-4">
                                  <div className="font-semibold text-slate-900">
                                    {product.name}
                                  </div>
                                  <div className="text-xs text-slate-500 font-mono-num">
                                    {product.code}
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-600">
                                  {catName}
                                </td>
                                <td className="py-3 px-4 text-center font-mono-num font-bold text-teal-800">
                                  {formatNumber(qty)} {unitName}
                                </td>
                                <td className="py-3 px-4 text-center font-mono-num text-slate-600">
                                  {formatNumber(product.stock)} {unitName}
                                </td>
                                <td className="py-3 px-4 text-left font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                                  {formatCurrency(
                                    qty * product.purchasePrice,
                                    currency
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: DISTRIBUTE ALL MERCHANDISE ACROSS WAREHOUSES */}
      {activeTab === 'distribute' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  توزيع كل البضاعة على المخازن
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  حدد كمية كل منتج داخل كل مخزن (بشرط ألا يتجاوز المجموع إجمالي الرصيد المتوفر للمنتج).
                </p>
              </div>

              {warehouses.length > 0 && metrics.unassignedUnits > 0 && (
                <div className="flex items-center gap-2 flex-wrap bg-slate-50 border border-slate-200 rounded-lg p-2">
                  <span className="text-xs font-medium text-slate-600 px-1">
                    توزيع كل غير الموزع على:
                  </span>
                  <select
                    value={bulkTargetWhId}
                    onChange={(e) => setBulkTargetWhId(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDistributeAllToWh(bulkTargetWhId)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
                  >
                    توزيع الآن
                  </button>
                </div>
              )}
            </div>

            {warehouses.length > 0 && products.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={distSearch}
                    onChange={(e) => setDistSearch(e.target.value)}
                    placeholder="ابحث باسم المنتج أو الكود..."
                    className="w-full pr-9 pl-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={distOnlyUnassigned}
                    onChange={(e) => setDistOnlyUnassigned(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>عرض المنتجات غير الموزعة بالكامل فقط</span>
                </label>
              </div>
            )}
          </div>

          {warehouses.length === 0 ? (
            <div className="p-12 text-center">
              <WarehouseIcon className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-800">
                أضف مخزناً واحداً على الأقل لتبدأ توزيع البضاعة
              </p>
              <button
                type="button"
                onClick={openAddWhModal}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة مخزن جديد</span>
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              لا توجد منتجات في النظام حالياً. أضف منتجاتك من صفحة المنتجات والأقسام لتوزيعها هنا.
            </div>
          ) : distFilteredProducts.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              لا توجد منتجات مطابقة للتصفية الحالية.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 min-w-[200px]">المنتج</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">
                        إجمالي المتوفر
                      </th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">
                        متبقي للتوزيع
                      </th>
                      {warehouses.map((wh) => (
                        <th
                          key={wh.id}
                          className="py-3 px-3 text-center min-w-[130px] whitespace-nowrap"
                        >
                          {wh.name}
                        </th>
                      ))}
                      <th className="py-3 px-3 text-center whitespace-nowrap">
                        تعبئة سريعة
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {distFilteredProducts.map((prod) => {
                      const row = distDraft[prod.id] || {};
                      const unitObj = prod.unitId ? unitMap[prod.unitId] : undefined;
                      const allowDecimals = unitObj?.allowDecimals ?? false;
                      const unitName = unitObj ? unitObj.name : 'قطعة';
                      const sum = Number(
                        Object.values(row)
                          .reduce(
                            (a, b) => a + (Number.isFinite(b) && b > 0 ? b : 0),
                            0
                          )
                          .toFixed(3)
                      );
                      const remaining = Number((prod.stock - sum).toFixed(3));
                      const defaultWh =
                        warehouses.find((w) => w.isDefault) || warehouses[0];

                      return (
                        <tr
                          key={prod.id}
                          className={
                            remaining < -0.001 ? 'bg-red-50/50' : 'hover:bg-slate-50/60'
                          }
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">
                              {prod.name}
                            </div>
                            <div className="text-xs text-slate-500 font-mono-num">
                              {prod.code} · {unitName}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-mono-num font-bold text-slate-900">
                            {formatNumber(prod.stock)}
                          </td>
                          <td className="py-3 px-3 text-center font-mono-num font-bold">
                            {remaining < -0.001 ? (
                              <span className="text-red-600">
                                تجاوز ({formatNumber(Math.abs(remaining))})
                              </span>
                            ) : remaining > 0.001 ? (
                              <span className="text-amber-600">
                                {formatNumber(remaining)}
                              </span>
                            ) : (
                              <span className="text-emerald-700">0 (موزع)</span>
                            )}
                          </td>
                          {warehouses.map((wh) => (
                            <td key={wh.id} className="py-2.5 px-3 text-center">
                              <input
                                type="number"
                                min="0"
                                step={allowDecimals ? '0.01' : '1'}
                                value={row[wh.id] ?? 0}
                                onChange={(e) =>
                                  handleDistCellChange(
                                    prod.id,
                                    wh.id,
                                    e.target.value,
                                    allowDecimals
                                  )
                                }
                                className="w-24 px-2.5 py-1.5 text-center text-xs font-mono-num bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                              />
                            </td>
                          ))}
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {remaining > 0.001 && defaultWh ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleFillRemainingInRow(prod, defaultWh.id)
                                }
                                className="px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md"
                              >
                                الباقي في {defaultWh.name}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  {distValidation.hasError ? (
                    <span className="font-semibold text-red-600">
                      يوجد منتج تتجاوز كميته الموزعة إجمالي المخزون المتاح — يرجى التصحيح قبل الحفظ.
                    </span>
                  ) : distValidation.changedCount > 0 ? (
                    <span className="font-semibold text-teal-800">
                      تعديلات جاهزة للحفظ على {formatNumber(distValidation.changedCount)} منتج
                    </span>
                  ) : (
                    <span>التوزيع الحالي متطابق مع المحفوظ.</span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={resetDistDraftFromProducts}
                    disabled={distValidation.changedCount === 0}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40"
                  >
                    تراجع عن التعديلات
                  </button>
                  <button
                    type="button"
                    disabled={
                      distValidation.hasError || distValidation.changedCount === 0
                    }
                    onClick={handleSaveDistribution}
                    className="px-5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors"
                  >
                    حفظ توزيع البضاعة
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: WAREHOUSE-TO-WAREHOUSE TRANSFERS + HISTORY */}
      {activeTab === 'transfer' && (
        <div className="space-y-6">
          {warehouses.length < 2 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <ArrowLeftRight className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-900">
                تحتاج إلى مخزنين على الأقل لإجراء التحويل
              </h3>
              <p className="text-sm text-slate-500 mt-1 mb-5">
                أضف مخزناً ثانياً لتتمكن من نقل وتحويل البضاعة بين المخازن وتسجيل أذون التحويل.
              </p>
              <button
                type="button"
                onClick={openAddWhModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة مخزن جديد</span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleConfirmTransfer}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
            >
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-base font-bold text-slate-900">
                  إذن تحويل بضاعة بين المخازن
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  اختر المخزن المصدر والمخزن المستلم وحدد الكميات المراد نقلها
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    من مخزن (المصدر) *
                  </label>
                  <select
                    value={fromWhId}
                    onChange={(e) => {
                      const nextFrom = e.target.value;
                      setFromWhId(nextFrom);
                      setTransferQtys({});
                      if (nextFrom === toWhId) {
                        const alt = warehouses.find((w) => w.id !== nextFrom);
                        if (alt) setToWhId(alt.id);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-1 flex justify-center">
                  <button
                    type="button"
                    onClick={handleSwapWarehouses}
                    title="تبديل المخزنين"
                    className="p-2.5 text-slate-600 hover:text-teal-700 bg-slate-50 border border-slate-200 hover:bg-teal-50 rounded-lg transition-colors"
                  >
                    <ArrowRightLeft className="w-4 h-4" />
                  </button>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    إلى مخزن (المستلم) *
                  </label>
                  <select
                    value={toWhId}
                    onChange={(e) => setToWhId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {warehouses
                      .filter((w) => w.id !== fromWhId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ملاحظات (اختياري)
                  </label>
                  <input
                    type="text"
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                    placeholder="سبب التحويل..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {/* Filter & Quick Fill in Source Warehouse */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={transferSearch}
                    onChange={(e) => setTransferSearch(e.target.value)}
                    placeholder="ابحث في أصناف المخزن المصدر..."
                    className="w-full pr-9 pl-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                </div>

                {sourceProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={handleFillAllTransferSource}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                  >
                    تحديد كامل الكميات المتاحة في المصدر
                  </button>
                )}
              </div>

              {sourceProducts.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-lg p-8 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    لا توجد بضاعة متوفرة حالياً في المخزن المصدر المحدد.
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    وزع البضاعة على المخازن أولاً أو اختر مخزناً آخر كمصدر للتحويل.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-sm text-right border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-2.5 px-4">المنتج</th>
                        <th className="py-2.5 px-3 text-center">
                          المتوفر في المصدر
                        </th>
                        <th className="py-2.5 px-3 text-center">
                          المتوفر في المستلم
                        </th>
                        <th className="py-2.5 px-3 text-center">
                          الكمية المحولة
                        </th>
                        <th className="py-2.5 px-3 text-center">إجراء سريع</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sourceProducts.map(({ product, sourceQty, destQty }) => {
                        const unitObj = product.unitId
                          ? unitMap[product.unitId]
                          : undefined;
                        const allowDecimals = unitObj?.allowDecimals ?? false;
                        const unitName = unitObj ? unitObj.name : 'قطعة';
                        const chosen = transferQtys[product.id] || 0;

                        return (
                          <tr key={product.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4">
                              <div className="font-semibold text-slate-900">
                                {product.name}
                              </div>
                              <div className="text-xs text-slate-500 font-mono-num">
                                {product.code}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono-num font-semibold text-slate-900">
                              {formatNumber(sourceQty)} {unitName}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono-num text-slate-600">
                              {formatNumber(destQty)} {unitName}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <input
                                type="number"
                                min="0"
                                max={sourceQty}
                                step={allowDecimals ? '0.01' : '1'}
                                value={chosen}
                                onChange={(e) => {
                                  const parsed = allowDecimals
                                    ? parseFloat(e.target.value || '0')
                                    : parseInt(e.target.value || '0', 10);
                                  const val = Math.max(
                                    0,
                                    Math.min(
                                      sourceQty,
                                      Number.isNaN(parsed)
                                        ? 0
                                        : Number(parsed.toFixed(3))
                                    )
                                  );
                                  setTransferQtys((prev) => ({
                                    ...prev,
                                    [product.id]: val,
                                  }));
                                }}
                                className="w-24 px-2.5 py-1 text-center text-sm font-mono-num border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setTransferQtys((prev) => ({
                                    ...prev,
                                    [product.id]: sourceQty,
                                  }))
                                }
                                className="px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md"
                              >
                                الكل ({formatNumber(sourceQty)})
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm text-slate-700">
                  إجمالي المحدد للتحويل:{' '}
                  <strong className="font-mono-num text-slate-900">
                    {formatNumber(transferSummary.lines)}
                  </strong>{' '}
                  صنف ·{' '}
                  <strong className="font-mono-num text-teal-800">
                    {formatNumber(transferSummary.totalUnits)}
                  </strong>{' '}
                  وحدة
                </div>

                <button
                  type="submit"
                  disabled={
                    transferSummary.lines === 0 || !fromWhId || !toWhId || fromWhId === toWhId
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>تأكيد التحويل بين المخازن</span>
                </button>
              </div>
            </form>
          )}

          {/* Transfers Log Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">
                سجل التحويلات المخزنية
              </h3>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={transferHistorySearch}
                  onChange={(e) => setTransferHistorySearch(e.target.value)}
                  placeholder="ابحث برقم الإذن أو المخزن أو الصنف..."
                  className="w-full pr-9 pl-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                />
              </div>
            </div>

            {filteredTransfers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {transfers.length === 0
                  ? 'لا توجد حركات تحويل مسجلة بين المخازن حتى الآن.'
                  : 'لا توجد حركات تحويل مطابقة للبحث.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">رقم الإذن</th>
                      <th className="py-3 px-4">التاريخ والوقت</th>
                      <th className="py-3 px-4">من مخزن</th>
                      <th className="py-3 px-4">إلى مخزن</th>
                      <th className="py-3 px-4 text-center">الأصناف / الكمية</th>
                      <th className="py-3 px-4">ملاحظات</th>
                      <th className="py-3 px-4 text-left">التفاصيل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTransfers.map((trf) => {
                      const totalUnits = trf.items.reduce(
                        (s, it) => s + it.quantity,
                        0
                      );
                      return (
                        <tr key={trf.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                            {trf.transferNumber}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                            {formatDateTime(trf.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-slate-700 font-medium">
                            {trf.fromWarehouseName}
                          </td>
                          <td className="py-3 px-4 text-teal-800 font-semibold">
                            {trf.toWarehouseName}
                          </td>
                          <td className="py-3 px-4 text-center font-mono-num text-slate-800">
                            {formatNumber(trf.items.length)} صنف ·{' '}
                            {formatNumber(totalUnits)}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500 max-w-[200px] truncate">
                            {trf.notes || '—'}
                          </td>
                          <td className="py-3 px-4 text-left">
                            <button
                              type="button"
                              onClick={() => setViewingTransfer(trf)}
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
        </div>
      )}

      {/* Add / Edit Warehouse Modal */}
      {isWhModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                {editingWh ? 'تعديل بيانات المخزن' : 'إضافة مخزن جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setIsWhModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveWarehouse} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  اسم المخزن *
                </label>
                <input
                  type="text"
                  required
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  placeholder="مثال: المخزن الرئيسي، مخزن فرع مدينة نصر"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  العنوان / الموقع (اختياري)
                </label>
                <input
                  type="text"
                  value={whLocation}
                  onChange={(e) => setWhLocation(e.target.value)}
                  placeholder="مثال: الدور الأرضي - المنطقة الصناعية"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  أمين المخزن / المسؤول (اختياري)
                </label>
                <input
                  type="text"
                  value={whManager}
                  onChange={(e) => setWhManager(e.target.value)}
                  placeholder="اسم المسؤول عن المخزن"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={whIsDefault}
                  onChange={(e) => setWhIsDefault(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>تعيين كمخزن افتراضي للمشتريات والمبيعات</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsWhModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {editingWh ? 'حفظ التعديلات' : 'حفظ المخزن'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Voucher Details Modal */}
      {viewingTransfer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-bold text-slate-900 font-mono-num">
                  إذن تحويل {viewingTransfer.transferNumber}
                </h2>
                <div className="text-xs text-slate-500 mt-0.5">
                  من: {viewingTransfer.fromWarehouseName} &larr; إلى:{' '}
                  {viewingTransfer.toWarehouseName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingTransfer(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-wrap gap-2 justify-between">
                <span>{formatDateTime(viewingTransfer.createdAt)}</span>
                {viewingTransfer.notes && (
                  <span>ملاحظات: {viewingTransfer.notes}</span>
                )}
              </div>

              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2 px-3">الصنف</th>
                    <th className="py-2 px-3 text-left">الكمية المحولة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewingTransfer.items.map((item) => (
                    <tr key={item.productId}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono-num">
                          {item.code}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono-num font-bold text-teal-800">
                        {formatNumber(item.quantity)} {item.unitName || 'قطعة'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
