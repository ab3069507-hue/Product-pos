import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Printer,
  ShoppingBag,
  Pencil,
  Trash2,
  RefreshCw,
  X,
  Check,
  Package,
  FolderKanban,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import {
  Product,
  ProductCategory,
  UnitOfMeasure,
  Warehouse,
} from '../types/store';
import {
  formatCurrency,
  formatNumber,
  generateEAN13,
  generateProductCode,
  getProductWarehouseStock,
  getProductUnassignedStock,
} from '../utils/formatters';
import { BarcodeSvg } from './BarcodeSvg';

interface ProductsPageProps {
  products: Product[];
  categories: ProductCategory[];
  units: UnitOfMeasure[];
  warehouses: Warehouse[];
  currency: string;
  treasuryBalance: number;
  onAddProduct: (
    data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
    options?: { recordInitialPurchase?: boolean; warehouseId?: string }
  ) => Product;
  onUpdateProduct: (
    id: string,
    updates: Partial<Omit<Product, 'id' | 'createdAt'>>
  ) => void;
  onDeleteProduct: (id: string) => void;
  onPurchaseProduct: (
    productId: string,
    quantity: number,
    unitPurchasePrice: number,
    warehouseId?: string
  ) => { success: boolean; totalCost: number; productName: string };
  onAddCategory: (name: string, description?: string) => ProductCategory;
  onUpdateCategory: (id: string, name: string, description?: string) => void;
  onDeleteCategory: (id: string) => void;
  onPrintBarcodes: (items: Array<{ product: Product; copies: number }>) => void;
  onGoToUnitsPage: () => void;
  onGoToWarehousesPage: () => void;
}

type StockFilter = 'all' | 'in_stock' | 'low' | 'out';

export function ProductsPage({
  products,
  categories,
  units,
  warehouses,
  currency,
  treasuryBalance,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onPurchaseProduct,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onPrintBarcodes,
  onGoToUnitsPage,
  onGoToWarehousesPage,
}: ProductsPageProps) {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Add / Edit Product Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formUnitId, setFormUnitId] = useState('');
  const [formPurchasePrice, setFormPurchasePrice] = useState('');
  const [formSellingPrice, setFormSellingPrice] = useState('');
  const [formStock, setFormStock] = useState('');
  const [formWarehouseId, setFormWarehouseId] = useState('');
  const [autoPrintOnSave, setAutoPrintOnSave] = useState(true);
  const [autoPrintCopies, setAutoPrintCopies] = useState('1');
  const [recordInitialPurchase, setRecordInitialPurchase] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [inlineNewCategory, setInlineNewCategory] = useState('');
  const [showInlineCategoryInput, setShowInlineCategoryInput] = useState(false);

  // Categories Management Modal State
  const [isCategoriesModalOpen, setIsCategoriesModalOpen] = useState(false);
  const [catNameInput, setCatNameInput] = useState('');
  const [catDescInput, setCatDescInput] = useState('');
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(
    null
  );

  // Quick Purchase (شراء) Modal State
  const [purchaseTarget, setPurchaseTarget] = useState<Product | null>(null);
  const [purchaseQty, setPurchaseQty] = useState('1');
  const [purchaseUnitCost, setPurchaseUnitCost] = useState('');
  const [purchaseWarehouseId, setPurchaseWarehouseId] = useState('');
  const [printAfterPurchase, setPrintAfterPurchase] = useState(false);

  // Print Copies Modal State
  const [printDialogItems, setPrintDialogItems] = useState<Array<{
    product: Product;
    copies: number;
  }> | null>(null);

  const categoryMap = useMemo(() => {
    const map: Record<string, ProductCategory> = {};
    for (const c of categories) map[c.id] = c;
    return map;
  }, [categories]);

  const unitMap = useMemo(() => {
    const map: Record<string, UnitOfMeasure> = {};
    for (const u of units) map[u.id] = u;
    return map;
  }, [units]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const metrics = useMemo(() => {
    let totalUnits = 0;
    let inventoryCostValue = 0;
    let lowStockCount = 0;
    for (const p of products) {
      totalUnits += p.stock;
      inventoryCostValue += p.stock * p.purchasePrice;
      if (p.stock <= 5) lowStockCount += 1;
    }
    return {
      totalProducts: products.length,
      totalCategories: categories.length,
      totalUnits,
      inventoryCostValue,
      lowStockCount,
    };
  }, [products, categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all') {
        if (categoryFilter === 'uncategorized' && p.categoryId) return false;
        if (categoryFilter !== 'uncategorized' && p.categoryId !== categoryFilter)
          return false;
      }

      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (stockFilter === 'in_stock') return p.stock > 5;
      if (stockFilter === 'low') return p.stock > 0 && p.stock <= 5;
      if (stockFilter === 'out') return p.stock === 0;
      return true;
    });
  }, [products, search, stockFilter, categoryFilter]);

  const selectedList = useMemo(
    () => products.filter((p) => selectedIds[p.id]),
    [products, selectedIds]
  );

  const selectedUnitInForm = formUnitId ? unitMap[formUnitId] : undefined;

  const openAddModal = () => {
    setEditingProduct(null);
    setFormName('');
    setFormDesc('');
    setFormCode(generateProductCode(products.map((p) => p.code)));
    setFormBarcode(generateEAN13());
    setFormCategoryId(categories[0]?.id || '');
    setFormUnitId(units[0]?.id || '');
    setFormPurchasePrice('');
    setFormSellingPrice('');
    setFormStock('0');
    const defaultWh = warehouses.find((w) => w.isDefault) || warehouses[0];
    setFormWarehouseId(defaultWh?.id || '');
    setAutoPrintOnSave(true);
    setAutoPrintCopies('1');
    setRecordInitialPurchase(false);
    setFormError(null);
    setShowInlineCategoryInput(false);
    setInlineNewCategory('');
    setIsFormOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormName(product.name);
    setFormDesc(product.description);
    setFormCode(product.code);
    setFormBarcode(product.barcode);
    setFormCategoryId(product.categoryId || '');
    setFormUnitId(product.unitId || '');
    setFormPurchasePrice(String(product.purchasePrice));
    setFormSellingPrice(String(product.sellingPrice));
    setFormStock(String(product.stock));
    setAutoPrintOnSave(false);
    setAutoPrintCopies('1');
    setRecordInitialPurchase(false);
    setFormError(null);
    setShowInlineCategoryInput(false);
    setInlineNewCategory('');
    setIsFormOpen(true);
  };

  const handleCreateInlineCategory = () => {
    if (!inlineNewCategory.trim()) return;
    const created = onAddCategory(inlineNewCategory.trim());
    setFormCategoryId(created.id);
    setInlineNewCategory('');
    setShowInlineCategoryInput(false);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const name = formName.trim();
    const code = formCode.trim();
    const barcode = formBarcode.trim() || generateEAN13();
    const purchasePrice = parseFloat(formPurchasePrice);
    const sellingPrice = parseFloat(formSellingPrice);
    const allowDecimals = selectedUnitInForm?.allowDecimals ?? false;
    const rawStock = allowDecimals
      ? parseFloat(formStock || '0')
      : parseInt(formStock || '0', 10);
    const stock = Number.isNaN(rawStock) ? -1 : Number(rawStock.toFixed(3));

    if (!name) {
      setFormError('يرجى إدخال اسم المنتج.');
      return;
    }
    if (!code) {
      setFormError('يرجى إدخال كود المنتج.');
      return;
    }
    if (Number.isNaN(purchasePrice) || purchasePrice < 0) {
      setFormError('يرجى إدخال سعر شراء صحيح.');
      return;
    }
    if (Number.isNaN(sellingPrice) || sellingPrice < 0) {
      setFormError('يرجى إدخال سعر بيع صحيح.');
      return;
    }
    if (stock < 0) {
      setFormError('يرجى إدخال الكمية المتوفرة بشكل صحيح.');
      return;
    }

    const payload = {
      name,
      description: formDesc.trim(),
      code,
      barcode,
      categoryId: formCategoryId || undefined,
      unitId: formUnitId || undefined,
      purchasePrice,
      sellingPrice,
      stock,
    };

    if (editingProduct) {
      onUpdateProduct(editingProduct.id, payload);
      setIsFormOpen(false);
      showToast(`تم تحديث بيانات المنتج "${name}".`);
      if (autoPrintOnSave) {
        const copies = Math.max(1, parseInt(autoPrintCopies || '1', 10) || 1);
        onPrintBarcodes([
          {
            product: {
              ...editingProduct,
              ...payload,
            },
            copies,
          },
        ]);
      }
    } else {
      const created = onAddProduct(payload, {
        recordInitialPurchase,
        warehouseId: formWarehouseId || undefined,
      });
      setIsFormOpen(false);
      showToast(
        recordInitialPurchase && stock > 0
          ? `تمت إضافة "${name}" وتسجيل المشتريات وخصم ${formatCurrency(
              stock * purchasePrice,
              currency
            )} من الخزنة.`
          : `تمت إضافة المنتج "${name}" بنجاح.`
      );
      if (autoPrintOnSave) {
        const copies = Math.max(1, parseInt(autoPrintCopies || '1', 10) || 1);
        onPrintBarcodes([{ product: created, copies }]);
      }
    }
  };

  const openPurchaseModal = (product: Product) => {
    setPurchaseTarget(product);
    setPurchaseQty('1');
    setPurchaseUnitCost(String(product.purchasePrice));
    const defaultWh = warehouses.find((w) => w.isDefault) || warehouses[0];
    setPurchaseWarehouseId(defaultWh?.id || '');
    setPrintAfterPurchase(false);
  };

  const handleConfirmPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseTarget) return;
    const unitObj = purchaseTarget.unitId ? unitMap[purchaseTarget.unitId] : undefined;
    const qty = unitObj?.allowDecimals
      ? parseFloat(purchaseQty)
      : parseInt(purchaseQty, 10);
    const unitCost = parseFloat(purchaseUnitCost);
    if (Number.isNaN(qty) || qty <= 0) return;
    if (Number.isNaN(unitCost) || unitCost < 0) return;

    const result = onPurchaseProduct(
      purchaseTarget.id,
      qty,
      unitCost,
      purchaseWarehouseId || undefined
    );
    if (result.success) {
      const updatedProduct: Product = {
        ...purchaseTarget,
        stock: Number((purchaseTarget.stock + qty).toFixed(3)),
        purchasePrice: unitCost,
      };
      setPurchaseTarget(null);
      showToast(
        `تم شراء ${qty} ${unitObj ? unitObj.name : 'قطعة'} من "${
          result.productName
        }" وخصم ${formatCurrency(result.totalCost, currency)} من الخزنة تلقائياً.`
      );
      if (printAfterPurchase) {
        onPrintBarcodes([
          { product: updatedProduct, copies: Math.max(1, Math.round(qty)) },
        ]);
      }
    }
  };

  const handleCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameInput.trim()) return;
    if (editingCategory) {
      onUpdateCategory(editingCategory.id, catNameInput, catDescInput);
      setEditingCategory(null);
    } else {
      onAddCategory(catNameInput, catDescInput);
    }
    setCatNameInput('');
    setCatDescInput('');
  };

  const toggleSelectAll = () => {
    if (
      filteredProducts.length > 0 &&
      filteredProducts.every((p) => selectedIds[p.id])
    ) {
      const next = { ...selectedIds };
      filteredProducts.forEach((p) => delete next[p.id]);
      setSelectedIds(next);
    } else {
      const next = { ...selectedIds };
      filteredProducts.forEach((p) => {
        next[p.id] = true;
      });
      setSelectedIds(next);
    }
  };

  const openBatchPrintDialog = () => {
    const targets = selectedList.length > 0 ? selectedList : filteredProducts;
    if (targets.length === 0) return;
    setPrintDialogItems(
      targets.map((product) => ({
        product,
        copies: 1,
      }))
    );
  };

  const purchaseTargetUnit = purchaseTarget?.unitId
    ? unitMap[purchaseTarget.unitId]
    : undefined;

  const purchasePreviewTotal =
    (parseFloat(purchaseQty || '0') || 0) *
    (parseFloat(purchaseUnitCost || '0') || 0);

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
          <div className="text-xs font-medium text-slate-500">
            إجمالي المنتجات والأقسام
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatNumber(metrics.totalProducts)}{' '}
            <span className="text-sm font-normal text-slate-500">
              · {formatNumber(metrics.totalCategories)} قسم
            </span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            إجمالي الكميات بالمخزون
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatNumber(metrics.totalUnits)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            قيمة المخزون (سعر الشراء)
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatCurrency(metrics.inventoryCostValue, currency)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            منتجات منخفضة أو نافذة
          </div>
          <div
            className={`mt-1.5 text-2xl font-bold font-mono-num ${
              metrics.lowStockCount > 0 ? 'text-amber-600' : 'text-emerald-600'
            }`}
          >
            {formatNumber(metrics.lowStockCount)}
          </div>
        </div>
      </div>

      {/* Main Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم المنتج، كود المنتج، أو الباركود..."
              className="w-full pr-9 pl-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
            />
          </div>

          {/* Category Filter Select */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="تصفية حسب القسم"
            className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">كل الأقسام</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
            <option value="uncategorized">بدون قسم</option>
          </select>

          {/* Interactive Stock Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'in_stock', label: 'متوفر' },
                { id: 'low', label: 'منخفض' },
                { id: 'out', label: 'نفذ' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStockFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  stockFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={onGoToWarehousesPage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <WarehouseIcon className="w-4 h-4 text-teal-700" />
            <span>توزيع على المخازن ({warehouses.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCategoriesModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FolderKanban className="w-4 h-4 text-teal-700" />
            <span>الأقسام ({categories.length})</span>
          </button>

          <button
            type="button"
            onClick={openBatchPrintDialog}
            disabled={filteredProducts.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>
              {selectedList.length > 0
                ? `طباعة الباركود (${selectedList.length})`
                : 'طباعة الباركودات'}
            </span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة منتج</span>
          </button>
        </div>
      </div>

      {/* Products Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              {products.length === 0
                ? 'لا توجد منتجات مسجلة حتى الآن'
                : 'لا توجد منتجات مطابقة للبحث'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              {products.length === 0
                ? 'أضف الأقسام وأضف أول منتج مع وحدة القياس والباركود وسعر الشراء والبيع.'
                : 'جرب تغيير كلمات البحث أو إزالة الفلتر لعرض المنتجات.'}
            </p>
            {products.length === 0 && (
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsCategoriesModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  <FolderKanban className="w-4 h-4" />
                  <span>إضافة الأقسام</span>
                </button>
                <button
                  type="button"
                  onClick={openAddModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة أول منتج</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={
                        filteredProducts.length > 0 &&
                        filteredProducts.every((p) => selectedIds[p.id])
                      }
                      onChange={toggleSelectAll}
                      aria-label="تحديد جميع المنتجات"
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                  </th>
                  <th className="py-3 px-4">المنتج والقسم</th>
                  <th className="py-3 px-4">الباركود</th>
                  <th className="py-3 px-4 text-left">سعر الشراء</th>
                  <th className="py-3 px-4 text-left">سعر البيع</th>
                  <th className="py-3 px-4 text-center">المتوفر والوحدة</th>
                  <th className="py-3 px-4 text-left">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const profit = product.sellingPrice - product.purchasePrice;
                  const catName = product.categoryId
                    ? categoryMap[product.categoryId]?.name
                    : undefined;
                  const unitObj = product.unitId ? unitMap[product.unitId] : undefined;
                  const unitName = unitObj ? unitObj.name : 'قطعة';

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4 align-middle">
                        <input
                          type="checkbox"
                          checked={!!selectedIds[product.id]}
                          onChange={(e) =>
                            setSelectedIds((prev) => ({
                              ...prev,
                              [product.id]: e.target.checked,
                            }))
                          }
                          aria-label={`تحديد ${product.name}`}
                          className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                        />
                      </td>
                      <td className="py-3 px-4 align-middle min-w-[230px]">
                        <div className="font-semibold text-slate-900">
                          {product.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono-num text-slate-700 font-medium">
                            {product.code}
                          </span>
                          {catName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-teal-700 font-medium">
                                {catName}
                              </span>
                            </>
                          )}
                          {product.description && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[240px]">
                                {product.description}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-4 align-middle">
                        <div className="w-36 bg-white border border-slate-200 rounded p-1 flex justify-center">
                          <BarcodeSvg
                            value={product.barcode}
                            height={26}
                            width={1.1}
                            fontSize={9}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle text-left font-mono-num text-slate-700 whitespace-nowrap">
                        {formatCurrency(product.purchasePrice, currency)}
                      </td>
                      <td className="py-3 px-4 align-middle text-left whitespace-nowrap">
                        <div className="font-semibold font-mono-num text-slate-900">
                          {formatCurrency(product.sellingPrice, currency)}
                        </div>
                        <div className="text-xs font-mono-num text-emerald-700">
                          ربح: {profit.toFixed(2)}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle text-center whitespace-nowrap">
                        <div className="font-bold font-mono-num text-slate-900">
                          {formatNumber(product.stock)}{' '}
                          <span className="text-xs font-normal text-slate-600">
                            {unitName}
                          </span>
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            product.stock === 0
                              ? 'text-red-600'
                              : product.stock <= 5
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          {product.stock === 0
                            ? 'نفذت الكمية'
                            : product.stock <= 5
                            ? 'مخزون منخفض'
                            : 'متوفر'}
                        </div>
                        {warehouses.length > 0 && product.stock > 0 && (
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-[200px] truncate">
                            {(() => {
                              const parts = warehouses
                                .map((wh) => {
                                  const qty = getProductWarehouseStock(product, wh.id);
                                  return qty > 0 ? `${wh.name}: ${formatNumber(qty)}` : null;
                                })
                                .filter(Boolean);
                              const unassigned = getProductUnassignedStock(product);
                              if (unassigned > 0) {
                                parts.push(`غير موزع: ${formatNumber(unassigned)}`);
                              }
                              return parts.join(' · ');
                            })()}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 align-middle text-left">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openPurchaseModal(product)}
                            title="شراء كمية جديدة وخصم التكلفة من الخزنة تلقائياً"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>شراء</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPrintDialogItems([{ product, copies: 1 }])
                            }
                            title="طباعة باركود المنتج"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>باركود</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            title="تعديل المنتج"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteProduct(product.id)}
                            title="حذف المنتج"
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* Add / Edit Product Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                {editingProduct ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 rounded-lg">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    اسم المنتج *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="مثال: سماعة بلوتوث لاسلكية"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      القسم
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setShowInlineCategoryInput((prev) => !prev)
                      }
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                    >
                      {showInlineCategoryInput ? 'إلغاء' : '+ قسم جديد'}
                    </button>
                  </div>

                  {showInlineCategoryInput ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={inlineNewCategory}
                        onChange={(e) => setInlineNewCategory(e.target.value)}
                        placeholder="اسم القسم الجديد..."
                        className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <button
                        type="button"
                        onClick={handleCreateInlineCategory}
                        className="px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                      >
                        حفظ
                      </button>
                    </div>
                  ) : (
                    <select
                      value={formCategoryId}
                      onChange={(e) => setFormCategoryId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="">بدون قسم</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      وحدة القياس
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFormOpen(false);
                        onGoToUnitsPage();
                      }}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                    >
                      إدارة الوحدات
                    </button>
                  </div>
                  <select
                    value={formUnitId}
                    onChange={(e) => setFormUnitId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">قطعة (افتراضي)</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    وصف المنتج
                  </label>
                  <textarea
                    rows={2}
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="مواصفات أو تفاصيل مختصرة عن المنتج..."
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    كود المنتج *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormCode(generateProductCode(products.map((p) => p.code)))
                      }
                      className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
                    >
                      توليد
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    الباركود (أو توليد باركود تلقائي)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formBarcode}
                      onChange={(e) => setFormBarcode(e.target.value)}
                      placeholder="اتركه للتوليد التلقائي"
                      className="flex-1 px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setFormBarcode(generateEAN13())}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>توليد باركود</span>
                    </button>
                  </div>
                </div>

                {/* Live Barcode Preview */}
                <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center justify-between gap-4">
                  <div className="text-xs text-slate-600">
                    معاينة الباركود الجاهز للطباعة:
                  </div>
                  <div className="bg-white border border-slate-200 rounded px-3 py-1.5">
                    <BarcodeSvg value={formBarcode} height={36} width={1.4} fontSize={11} />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    سعر الشراء ({currency}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formPurchasePrice}
                    onChange={(e) => setFormPurchasePrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    سعر البيع ({currency}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formSellingPrice}
                    onChange={(e) => setFormSellingPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    الكمية المتوفرة ({selectedUnitInForm?.name || 'قطعة'}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step={selectedUnitInForm?.allowDecimals ? '0.01' : '1'}
                    required
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    عدد ملصقات الباركود للطباعة
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    disabled={!autoPrintOnSave}
                    value={autoPrintCopies}
                    onChange={(e) => setAutoPrintCopies(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>

                {!editingProduct && warehouses.length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      توجيه الرصيد الافتتاحي إلى المخزن
                    </label>
                    <select
                      value={formWarehouseId}
                      onChange={(e) => setFormWarehouseId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="">بدون تحديد (غير موزع)</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                          {w.isDefault ? ' (الافتراضي)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoPrintOnSave}
                    onChange={(e) => setAutoPrintOnSave(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>طباعة الباركود تلقائياً فور حفظ المنتج</span>
                </label>

                {!editingProduct &&
                  parseFloat(formStock || '0') > 0 &&
                  parseFloat(formPurchasePrice || '0') > 0 && (
                    <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={recordInitialPurchase}
                        onChange={(e) => setRecordInitialPurchase(e.target.checked)}
                        className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span>
                        تسجيل الكمية كمشتريات وخصم{' '}
                        <strong className="font-mono-num text-slate-900">
                          {formatCurrency(
                            (parseFloat(formStock || '0') || 0) *
                              (parseFloat(formPurchasePrice || '0') || 0),
                            currency
                          )}
                        </strong>{' '}
                        من الخزنة تلقائياً
                      </span>
                    </label>
                  )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  {editingProduct ? 'حفظ التعديلات' : 'حفظ المنتج'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Categories Management Modal */}
      {isCategoriesModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[88vh] flex flex-col shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                إدارة أقسام المنتجات
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsCategoriesModalOpen(false);
                  setEditingCategory(null);
                  setCatNameInput('');
                  setCatDescInput('');
                }}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              <form
                onSubmit={handleCategorySubmit}
                className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3"
              >
                <div className="text-xs font-bold text-slate-700">
                  {editingCategory ? `تعديل قسم: ${editingCategory.name}` : 'إضافة قسم جديد'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={catNameInput}
                    onChange={(e) => setCatNameInput(e.target.value)}
                    placeholder="اسم القسم (مثال: إلكترونيات، ملابس)"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <input
                    type="text"
                    value={catDescInput}
                    onChange={(e) => setCatDescInput(e.target.value)}
                    placeholder="وصف مختصر (اختياري)"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {editingCategory && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(null);
                        setCatNameInput('');
                        setCatDescInput('');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md"
                    >
                      إلغاء
                    </button>
                  )}
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                  >
                    {editingCategory ? 'حفظ التعديل' : 'إضافة القسم'}
                  </button>
                </div>
              </form>

              {categories.length === 0 ? (
                <div className="text-center py-6 text-sm text-slate-500">
                  لا توجد أقسام مضافة بعد. أضف أول قسم بالأعلى.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {categories.map((cat) => {
                    const count = products.filter(
                      (p) => p.categoryId === cat.id
                    ).length;
                    return (
                      <div
                        key={cat.id}
                        className="p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">
                            {cat.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {count} منتج
                            {cat.description ? ` · ${cat.description}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCategory(cat);
                              setCatNameInput(cat.name);
                              setCatDescInput(cat.description || '');
                            }}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCategory(cat.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Purchase Product Modal (زر شراء — يسجل مشتريات ويخصم من الخزنة تلقائياً) */}
      {purchaseTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                شراء وتوريد كمية للمخزون
              </h2>
              <button
                type="button"
                onClick={() => setPurchaseTarget(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPurchase} className="p-6 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div className="font-semibold text-slate-900">
                  {purchaseTarget.name}
                </div>
                <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                  <span className="font-mono-num">{purchaseTarget.code}</span>
                  <span>·</span>
                  <span>
                    المتوفر حالياً: {purchaseTarget.stock}{' '}
                    {purchaseTargetUnit?.name || 'قطعة'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    الكمية ({purchaseTargetUnit?.name || 'قطعة'}) *
                  </label>
                  <input
                    type="number"
                    min={purchaseTargetUnit?.allowDecimals ? '0.01' : '1'}
                    step={purchaseTargetUnit?.allowDecimals ? '0.01' : '1'}
                    required
                    value={purchaseQty}
                    onChange={(e) => setPurchaseQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    سعر شراء الوحدة ({currency}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={purchaseUnitCost}
                    onChange={(e) => setPurchaseUnitCost(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              {warehouses.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    المخزن المستلم للبضاعة
                  </label>
                  <select
                    value={purchaseWarehouseId}
                    onChange={(e) => setPurchaseWarehouseId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                        {w.isDefault ? ' (الافتراضي)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">الرصيد الحالي بالخزنة:</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatCurrency(treasuryBalance, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">إجمالي المبلغ المخصوم تلقائياً:</span>
                  <span className="font-mono-num font-bold text-red-600">
                    - {formatCurrency(purchasePreviewTotal, currency)}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between">
                  <span className="text-slate-700 font-medium">الخزنة بعد الشراء:</span>
                  <span
                    className={`font-mono-num font-bold ${
                      treasuryBalance - purchasePreviewTotal < 0
                        ? 'text-red-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatCurrency(treasuryBalance - purchasePreviewTotal, currency)}
                  </span>
                </div>
              </div>

              {treasuryBalance - purchasePreviewTotal < 0 && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  ملاحظة: قيمة الشراء تتجاوز رصيد الخزنة الحالي، وسيظهر الرصيد بالسالب بعد الخصم.
                </div>
              )}

              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printAfterPurchase}
                  onChange={(e) => setPrintAfterPurchase(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>طباعة ملصقات الباركود للكمية المشتراة تلقائياً</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPurchaseTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  تأكيد الشراء والخصم من الخزنة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Barcode Print Copies Dialog */}
      {printDialogItems && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                تجهيز طباعة الباركود
              </h2>
              <button
                type="button"
                onClick={() => setPrintDialogItems(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3 flex-1">
              <p className="text-xs text-slate-500">
                حدد عدد الملصقات المطلوب طباعتها لكل منتج، ثم اضغط طباعة لبدء الطباعة التلقائية.
              </p>
              {printDialogItems.map((item, idx) => (
                <div
                  key={item.product.id}
                  className="flex items-center justify-between gap-4 border border-slate-200 rounded-lg p-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {item.product.name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono-num">
                      {item.product.code} · {item.product.barcode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-slate-600">العدد:</span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={item.copies}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value || '1', 10) || 1);
                        setPrintDialogItems((prev) =>
                          prev
                            ? prev.map((entry, i) =>
                                i === idx ? { ...entry, copies: val } : entry
                              )
                            : null
                        );
                      }}
                      className="w-20 px-2.5 py-1.5 text-sm text-center font-mono-num border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPrintDialogItems(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const toPrint = printDialogItems;
                  setPrintDialogItems(null);
                  onPrintBarcodes(toPrint);
                }}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة الآن</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
