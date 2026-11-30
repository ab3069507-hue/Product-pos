import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Barcode,
  ScanBarcode,
  Plus,
  Minus,
  Trash2,
  FileText,
  FileSpreadsheet,
  Printer,
  CheckCircle2,
  ShoppingCart,
  Receipt,
  PauseCircle,
  PlayCircle,
  User,
  Percent,
  Banknote,
  Clock,
  X,
  Eye,
  Volume2,
  VolumeX,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import {
  Product,
  ProductCategory,
  UnitOfMeasure,
  Warehouse,
  CartItem,
  Invoice,
  InvoiceItem,
} from '../types/store';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getProductWarehouseStock,
} from '../utils/formatters';
import { exportInvoiceToExcel, exportInvoiceToPDF } from '../utils/exporters';

interface PosPageProps {
  products: Product[];
  categories: ProductCategory[];
  units: UnitOfMeasure[];
  warehouses: Warehouse[];
  invoices: Invoice[];
  currency: string;
  onCompleteSale: (
    items: InvoiceItem[],
    customerName: string,
    discount: number,
    paidAmount?: number,
    warehouseId?: string
  ) => Invoice | null;
  onPrintInvoice: (invoice: Invoice) => void;
}

interface HeldOrder {
  id: string;
  customerName: string;
  cart: CartItem[];
  discountValue: string;
  discountMode: 'amount' | 'percent';
  heldAt: string;
}

export function PosPage({
  products,
  categories,
  units,
  warehouses,
  invoices,
  currency,
  onCompleteSale,
  onPrintInvoice,
}: PosPageProps) {
  const [activeTab, setActiveTab] = useState<'terminal' | 'recent'>('terminal');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('all');
  const [hideOutOfStock, setHideOutOfStock] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [discountMode, setDiscountMode] = useState<'amount' | 'percent'>('amount');
  const [discountInput, setDiscountInput] = useState('');
  const [paidInput, setPaidInput] = useState('');

  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>([]);
  const [lastInvoice, setLastInvoice] = useState<Invoice | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [scanNotice, setScanNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [autoScanEnabled, setAutoScanEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastScannedProductId, setLastScannedProductId] = useState<string | null>(
    null
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const cartRef = useRef<CartItem[]>(cart);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastInputTimeRef = useRef<number>(0);
  const rapidInputStreakRef = useRef<number>(0);
  const autoScanTimerRef = useRef<number | null>(null);
  const globalBufferRef = useRef<string>('');
  const globalLastKeyRef = useRef<number>(0);
  const globalScanTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    return () => {
      if (autoScanTimerRef.current) window.clearTimeout(autoScanTimerRef.current);
      if (globalScanTimerRef.current) window.clearTimeout(globalScanTimerRef.current);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const commitCart = (
    updater: CartItem[] | ((prev: CartItem[]) => CartItem[])
  ) => {
    const next =
      typeof updater === 'function' ? updater(cartRef.current) : updater;
    cartRef.current = next;
    setCart(next);
  };

  const normalizeCode = (raw: string): string =>
    raw
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .trim()
      .toLowerCase();

  const playBeep = (kind: 'add' | 'increment' | 'error') => {
    if (!soundEnabled) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;

      if (kind === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(240, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.16);
      } else if (kind === 'increment') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.setValueAtTime(1280, now + 0.045);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.11);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1040, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      }
    } catch {
      // Ignore Web Audio errors in restricted environments
    }
  };

  const highlightScannedRow = (productId: string) => {
    setLastScannedProductId(productId);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setLastScannedProductId((prev) => (prev === productId ? null : prev));
    }, 1200);
  };

  const getInvoicePaymentNumbers = (inv: Invoice) => {
    const paid = inv.paidAmount ?? inv.total;
    const remaining = inv.remainingAmount ?? Number((inv.total - paid).toFixed(2));
    return { paid, remaining };
  };

  const closePreviewModal = () => {
    setPreviewInvoice(null);
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
  };

  const showScanNotice = (type: 'success' | 'error', text: string) => {
    setScanNotice({ type, text });
    window.setTimeout(() => {
      setScanNotice((prev) => (prev?.text === text ? null : prev));
    }, 3000);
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

  const getAvailableStock = (product: Product): number => {
    if (selectedWarehouseId === 'all' || warehouses.length === 0) {
      return product.stock;
    }
    return getProductWarehouseStock(product, selectedWarehouseId);
  };

  const filteredProducts = useMemo(() => {
    const q = normalizeCode(query);
    return products.filter((p) => {
      const avail =
        selectedWarehouseId === 'all' || warehouses.length === 0
          ? p.stock
          : getProductWarehouseStock(p, selectedWarehouseId);
      if (hideOutOfStock && avail <= 0) return false;
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        normalizeCode(p.code).includes(q) ||
        normalizeCode(p.barcode).includes(q)
      );
    });
  }, [
    products,
    query,
    categoryFilter,
    hideOutOfStock,
    selectedWarehouseId,
    warehouses.length,
  ]);

  const addToCart = (
    product: Product,
    source: 'click' | 'scan' = 'click'
  ): boolean => {
    const unitObj = product.unitId ? unitMap[product.unitId] : undefined;
    const unitName = unitObj ? unitObj.name : 'قطعة';
    const allowDecimals = unitObj?.allowDecimals ?? false;
    const availableStock = getAvailableStock(product);

    if (availableStock <= 0) {
      if (source === 'scan') playBeep('error');
      showScanNotice(
        'error',
        selectedWarehouseId !== 'all'
          ? `المنتج "${product.name}" غير متوفر في المخزن المحدد.`
          : `المنتج "${product.name}" غير متوفر بالمخزون.`
      );
      return false;
    }

    const existing = cartRef.current.find((item) => item.productId === product.id);
    if (existing) {
      if (existing.quantity >= availableStock) {
        if (source === 'scan') playBeep('error');
        showScanNotice(
          'error',
          `الحد الأقصى المتوفر من "${product.name}" هو ${availableStock} ${unitName}.`
        );
        return false;
      }

      const nextQty = Number(
        Math.min(availableStock, existing.quantity + 1).toFixed(3)
      );
      commitCart((prev) =>
        prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                quantity: nextQty,
                maxStock: availableStock,
              }
            : item
        )
      );
      highlightScannedRow(product.id);
      if (source === 'scan') {
        playBeep('increment');
        showScanNotice(
          'success',
          `تمت زيادة كمية "${product.name}" — الكمية الآن: ${nextQty} ${unitName}`
        );
      }
      return true;
    }

    const initialQty = Math.min(1, availableStock);
    commitCart((prev) => [
      ...prev,
      {
        productId: product.id,
        code: product.code,
        barcode: product.barcode,
        name: product.name,
        unitName,
        allowDecimals,
        unitPrice: product.sellingPrice,
        purchasePrice: product.purchasePrice,
        quantity: initialQty,
        maxStock: availableStock,
      },
    ]);
    highlightScannedRow(product.id);
    if (source === 'scan') {
      playBeep('add');
      showScanNotice(
        'success',
        `تمت إضافة "${product.name}" إلى الفاتورة (${initialQty} ${unitName})`
      );
    }
    return true;
  };

  const processScannedCode = (
    rawCode: string,
    allowSingleFilteredFallback = false
  ): boolean => {
    const norm = normalizeCode(rawCode);
    if (!norm) return false;

    const exactMatch = products.find(
      (p) =>
        normalizeCode(p.barcode) === norm || normalizeCode(p.code) === norm
    );

    if (exactMatch) {
      addToCart(exactMatch, 'scan');
      setQuery('');
      return true;
    }

    if (allowSingleFilteredFallback) {
      const matched = products.filter((p) => {
        if (hideOutOfStock && getAvailableStock(p) <= 0) return false;
        if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) {
          return false;
        }
        return (
          p.name.toLowerCase().includes(norm) ||
          normalizeCode(p.code).includes(norm) ||
          normalizeCode(p.barcode).includes(norm)
        );
      });
      if (matched.length === 1) {
        addToCart(matched[0], 'scan');
        setQuery('');
        return true;
      }
    }

    playBeep('error');
    showScanNotice(
      'error',
      `لم يتم العثور على منتج مطابق للباركود "${rawCode.trim()}".`
    );
    return false;
  };

  const handleScannerInputChange = (nextVal: string) => {
    const now = Date.now();
    const deltaLength = nextVal.length - query.length;
    if (deltaLength >= 4) {
      rapidInputStreakRef.current = 4;
    } else if (deltaLength > 0 && now - lastInputTimeRef.current <= 75) {
      rapidInputStreakRef.current += deltaLength;
    } else if (now - lastInputTimeRef.current > 180 || deltaLength <= 0) {
      rapidInputStreakRef.current = 0;
    }
    lastInputTimeRef.current = now;

    if (autoScanTimerRef.current) {
      window.clearTimeout(autoScanTimerRef.current);
      autoScanTimerRef.current = null;
    }

    setQuery(nextVal);

    if (!autoScanEnabled) return;

    const norm = normalizeCode(nextVal);
    if (!norm) return;

    // Immediate auto-add when an exact unique barcode is scanned/entered
    if (norm.length >= 4) {
      const barcodeMatch = products.find(
        (p) => normalizeCode(p.barcode) === norm
      );
      if (barcodeMatch) {
        const hasLongerPrefixCollision =
          norm.length < 8 &&
          products.some(
            (other) =>
              other.id !== barcodeMatch.id &&
              normalizeCode(other.barcode).startsWith(norm)
          );
        if (!hasLongerPrefixCollision) {
          addToCart(barcodeMatch, 'scan');
          setQuery('');
          rapidInputStreakRef.current = 0;
          return;
        }
      }
    }

    // Rapid scanner burst fallback (for scanners without Enter suffix)
    if (rapidInputStreakRef.current >= 3 && norm.length >= 2) {
      autoScanTimerRef.current = window.setTimeout(() => {
        const exact = products.find(
          (p) =>
            normalizeCode(p.barcode) === norm || normalizeCode(p.code) === norm
        );
        if (exact) {
          addToCart(exact, 'scan');
          setQuery('');
          rapidInputStreakRef.current = 0;
        }
      }, 130);
    }
  };

  const handleBarcodeEnter = (e: React.FormEvent) => {
    e.preventDefault();
    if (autoScanTimerRef.current) {
      window.clearTimeout(autoScanTimerRef.current);
      autoScanTimerRef.current = null;
    }
    processScannedCode(query, true);
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    commitCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const clamped = Math.max(0, Math.min(nextQty, item.maxStock));
          return { ...item, quantity: clamped };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    commitCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const subtotal = useMemo(
    () =>
      Number(
        cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2)
      ),
    [cart]
  );

  const totalUnitsInCart = useMemo(
    () => Number(cart.reduce((sum, item) => sum + item.quantity, 0).toFixed(3)),
    [cart]
  );

  const discountAmount = useMemo(() => {
    const raw = parseFloat(discountInput || '0');
    if (Number.isNaN(raw) || raw <= 0 || subtotal <= 0) return 0;
    if (discountMode === 'percent') {
      const pct = Math.min(100, raw);
      return Number(((subtotal * pct) / 100).toFixed(2));
    }
    return Number(Math.min(raw, subtotal).toFixed(2));
  }, [discountInput, discountMode, subtotal]);

  const grandTotal = useMemo(
    () => Math.max(0, Number((subtotal - discountAmount).toFixed(2))),
    [subtotal, discountAmount]
  );

  const paidAmount = useMemo(() => {
    if (!paidInput.trim()) return grandTotal;
    const val = parseFloat(paidInput);
    return Number.isNaN(val) || val < 0 ? 0 : val;
  }, [paidInput, grandTotal]);

  const remainingAmount = useMemo(
    () => Number((grandTotal - paidAmount).toFixed(2)),
    [grandTotal, paidAmount]
  );

  const handleCheckout = (andPrint = false) => {
    if (cart.length === 0) return;
    const invoiceItems: InvoiceItem[] = cart.map((c) => ({
      productId: c.productId,
      code: c.code,
      barcode: c.barcode,
      name: c.name,
      unitName: c.unitName,
      unitPrice: c.unitPrice,
      purchasePrice: c.purchasePrice,
      quantity: c.quantity,
      lineTotal: Number((c.unitPrice * c.quantity).toFixed(2)),
    }));

    const created = onCompleteSale(
      invoiceItems,
      customerName,
      discountAmount,
      paidAmount,
      selectedWarehouseId === 'all' ? undefined : selectedWarehouseId
    );
    if (created) {
      setLastInvoice(created);
      setPreviewInvoice(created);
      commitCart([]);
      setCustomerName('');
      setDiscountInput('');
      setPaidInput('');
      if (andPrint) {
        onPrintInvoice(created);
      }
    }
  };

  // Hold (Park) current order
  const handleHoldCurrentOrder = () => {
    if (cart.length === 0) return;
    const held: HeldOrder = {
      id: `hold-${Date.now()}`,
      customerName: customerName.trim() || 'عميل معلق',
      cart,
      discountValue: discountInput,
      discountMode,
      heldAt: new Date().toISOString(),
    };
    setHeldOrders((prev) => [held, ...prev]);
    commitCart([]);
    setCustomerName('');
    setDiscountInput('');
    setPaidInput('');
    showScanNotice('success', 'تم تعليق الفاتورة مؤقتاً ويمكن استعادتها في أي وقت.');
  };

  const handleResumeHeldOrder = (order: HeldOrder) => {
    // Re-sync stock limits with current inventory
    const syncedCart = order.cart
      .map((item) => {
        const liveProd = products.find((p) => p.id === item.productId);
        if (!liveProd) return null;
        const avail = getAvailableStock(liveProd);
        if (avail <= 0) return null;
        return {
          ...item,
          maxStock: avail,
          quantity: Math.min(item.quantity, avail),
        };
      })
      .filter((it): it is CartItem => it !== null);

    commitCart(syncedCart);
    setCustomerName(order.customerName === 'عميل معلق' ? '' : order.customerName);
    setDiscountInput(order.discountValue);
    setDiscountMode(order.discountMode);
    setPaidInput('');
    setHeldOrders((prev) => prev.filter((o) => o.id !== order.id));
  };

  const latestCallbacksRef = useRef({
    processScannedCode,
    handleCheckout,
    closePreviewModal,
    products,
    autoScanEnabled,
    activeTab,
    previewInvoice,
  });

  latestCallbacksRef.current = {
    processScannedCode,
    handleCheckout,
    closePreviewModal,
    products,
    autoScanEnabled,
    activeTab,
    previewInvoice,
  };

  // Global keyboard shortcuts + background HID Barcode Scanner wedge listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const {
        processScannedCode: runScan,
        handleCheckout: runCheckout,
        closePreviewModal: closePreview,
        products: currentProducts,
        autoScanEnabled: isAutoScan,
        activeTab: currentTab,
        previewInvoice: currentPreview,
      } = latestCallbacksRef.current;

      if (e.key === 'Escape' && currentPreview) {
        e.preventDefault();
        closePreview();
        return;
      }

      if (e.key === 'F2') {
        e.preventDefault();
        setActiveTab('terminal');
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
        return;
      }

      if (
        e.key === 'F9' &&
        cartRef.current.length > 0 &&
        currentTab === 'terminal' &&
        !currentPreview
      ) {
        e.preventDefault();
        runCheckout(false);
        return;
      }

      // Background HID barcode scanner capture when focus is not inside an input field
      if (currentTab !== 'terminal' || currentPreview) return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl === searchInputRef.current) return;

      const tag = activeEl?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const now = Date.now();
      if (
        (e.key === 'Enter' || e.key === 'Tab') &&
        globalBufferRef.current.length >= 3 &&
        now - globalLastKeyRef.current <= 140
      ) {
        e.preventDefault();
        if (globalScanTimerRef.current) {
          window.clearTimeout(globalScanTimerRef.current);
          globalScanTimerRef.current = null;
        }
        const scanned = globalBufferRef.current;
        globalBufferRef.current = '';
        runScan(scanned, false);
        searchInputRef.current?.focus();
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (now - globalLastKeyRef.current > 85) {
          globalBufferRef.current = '';
        }
        globalBufferRef.current += e.key;
        globalLastKeyRef.current = now;

        if (isAutoScan) {
          if (globalScanTimerRef.current) {
            window.clearTimeout(globalScanTimerRef.current);
          }
          const snapshot = globalBufferRef.current;
          if (snapshot.length >= 3) {
            globalScanTimerRef.current = window.setTimeout(() => {
              const norm = normalizeCode(snapshot);
              const exact = currentProducts.find(
                (p) =>
                  normalizeCode(p.barcode) === norm ||
                  normalizeCode(p.code) === norm
              );
              if (exact) {
                globalBufferRef.current = '';
                runScan(snapshot, false);
                searchInputRef.current?.focus();
              } else {
                globalBufferRef.current = '';
              }
            }, 130);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleDownloadPdf = async (invoice: Invoice) => {
    setIsExportingPdf(true);
    try {
      await exportInvoiceToPDF(invoice, currency);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const addQuickCash = (amount: number) => {
    const current = paidInput.trim() ? parseFloat(paidInput) || 0 : 0;
    setPaidInput(String(current + amount));
  };

  return (
    <div className="space-y-5">
      {/* POS Mode Switcher + Held Orders Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('terminal')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'terminal'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5 text-teal-700" />
            <span>شاشة الكاشير</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('recent')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'recent'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt className="w-3.5 h-3.5 text-slate-600" />
            <span>فواتير الجلسة ({formatNumber(invoices.length)})</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          {heldOrders.length > 0 && (
            <span className="font-semibold text-amber-700">
              فواتير معلقة: {heldOrders.length}
            </span>
          )}
          <span className="hidden sm:inline font-mono-num">
            F2: مسح الباركود · F9: إتمام البيع
          </span>
        </div>
      </div>

      {/* Held Orders Quick Bar */}
      {heldOrders.length > 0 && activeTab === 'terminal' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5 ml-2">
            <Clock className="w-3.5 h-3.5" />
            فواتير معلقة:
          </span>
          {heldOrders.map((order) => (
            <div
              key={order.id}
              className="inline-flex items-center gap-2 bg-white border border-amber-300 rounded-lg px-3 py-1.5 text-xs"
            >
              <button
                type="button"
                onClick={() => handleResumeHeldOrder(order)}
                className="inline-flex items-center gap-1.5 font-semibold text-slate-900 hover:text-teal-700"
              >
                <PlayCircle className="w-3.5 h-3.5 text-teal-700" />
                <span>
                  {order.customerName} ({order.cart.length} أصناف)
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setHeldOrders((prev) => prev.filter((o) => o.id !== order.id))
                }
                className="text-slate-400 hover:text-red-600"
                aria-label="حذف الفاتورة المعلقة"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'terminal' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Right Area (RTL): Scanner, Categories & Product Tiles */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            {/* Barcode Scanner & Filter Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              {/* Hardware Scanner Status & Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2 text-xs">
                  <ScanBarcode className="w-4 h-4 text-teal-700 shrink-0" />
                  <span className="font-bold text-slate-900">
                    قارئ الباركود
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-teal-700 font-medium">
                    {autoScanEnabled
                      ? 'إضافة تلقائية وزيادة الكمية عند المسح المتكرر'
                      : 'الوضع اليدوي (اضغط Enter بعد الكود)'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAutoScanEnabled((v) => !v);
                      searchInputRef.current?.focus();
                    }}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      autoScanEnabled
                        ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {autoScanEnabled ? 'المسح التلقائي: مفعّل' : 'المسح التلقائي: متوقف'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSoundEnabled((v) => !v);
                      searchInputRef.current?.focus();
                    }}
                    title={soundEnabled ? 'كتم صوت المسح' : 'تفعيل صوت المسح'}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      soundEnabled
                        ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    <span>{soundEnabled ? 'صوت' : 'صامت'}</span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleBarcodeEnter}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <div className="relative flex-1">
                  <Barcode className="w-4.5 h-4.5 text-teal-700 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    autoFocus
                    value={query}
                    onChange={(e) => handleScannerInputChange(e.target.value)}
                    placeholder="امسح الباركود بالقارئ للإضافة التلقائية أو ابحث بالاسم / الكود..."
                    className="w-full pr-11 pl-9 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        searchInputRef.current?.focus();
                      }}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      aria-label="مسح البحث"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  إضافة سريعة
                </button>
              </form>

              {/* Category Chips + Stock Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === 'all'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    كل الأقسام ({products.length})
                  </button>
                  {categories.map((cat) => {
                    const count = products.filter(
                      (p) => p.categoryId === cat.id
                    ).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryFilter(cat.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                          categoryFilter === cat.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
                        }`}
                      >
                        {cat.name} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {warehouses.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <WarehouseIcon className="w-3.5 h-3.5 text-teal-700" />
                      <select
                        value={selectedWarehouseId}
                        onChange={(e) => {
                          setSelectedWarehouseId(e.target.value);
                          commitCart([]);
                        }}
                        aria-label="مخزن الصرف"
                        className="px-2.5 py-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="all">كل المخازن</option>
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={hideOutOfStock}
                      onChange={(e) => setHideOutOfStock(e.target.checked)}
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>إخفاء النافذ</span>
                  </label>
                </div>
              </div>
            </div>

            {scanNotice && (
              <div
                className={`px-4 py-2.5 rounded-xl border text-sm font-medium ${
                  scanNotice.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {scanNotice.text}
              </div>
            )}

            {/* Product Tiles Grid */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-14 text-center">
                <Barcode className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-700">
                  {products.length === 0
                    ? 'لا توجد منتجات مسجلة في الكتالوج حتى الآن'
                    : 'لا توجد منتجات مطابقة للبحث أو القسم المحدد'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  أضف منتجاتك من صفحة المنتجات والأقسام لتظهر هنا مباشرة للبيع السريع.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredProducts.map((product) => {
                  const inCart = cart.find((c) => c.productId === product.id);
                  const availStock = getAvailableStock(product);
                  const outOfStock = availStock <= 0;
                  const unitObj = product.unitId ? unitMap[product.unitId] : undefined;
                  const unitLabel = unitObj ? unitObj.name : 'قطعة';
                  const catName = product.categoryId
                    ? categoryMap[product.categoryId]?.name
                    : undefined;

                  return (
                    <button
                      key={product.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => addToCart(product)}
                      className={`group text-right bg-white border rounded-xl p-4 transition-all duration-150 flex flex-col justify-between gap-3 ${
                        outOfStock
                          ? 'border-slate-200 opacity-50 cursor-not-allowed'
                          : inCart
                          ? 'border-teal-600 ring-1 ring-teal-600 bg-teal-50/25'
                          : 'border-slate-200 hover:border-slate-900 hover:shadow-xs'
                      }`}
                    >
                      <div className="w-full space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 line-clamp-2 group-hover:text-teal-800 transition-colors">
                            {product.name}
                          </span>
                          {inCart && (
                            <span className="px-2 py-0.5 text-xs font-bold font-mono-num bg-slate-900 text-white rounded-md shrink-0">
                              ×{inCart.quantity}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                          <span className="font-mono-num">{product.code}</span>
                          {catName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-teal-700 font-medium">
                                {catName}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="w-full pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-slate-400">
                            سعر {unitLabel}
                          </div>
                          <div className="text-base font-bold font-mono-num text-slate-900">
                            {formatCurrency(product.sellingPrice, currency)}
                          </div>
                        </div>

                        <span
                          className={`text-xs font-semibold ${
                            outOfStock
                              ? 'text-red-600'
                              : availStock <= 5
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          {outOfStock
                            ? 'نفذت الكمية'
                            : `${availStock} ${unitLabel}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Left Area (RTL): Sticky Cash Register Terminal */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-20">
            {/* Completed Invoice Export Card */}
            {lastInvoice && (() => {
              const { paid, remaining } = getInvoicePaymentNumbers(lastInvoice);
              return (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 text-emerald-950">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <div>
                        <div className="text-sm font-bold">
                          تم إتمام البيع وإصدار الفاتورة
                        </div>
                        <div className="text-xs text-emerald-800 font-mono-num mt-0.5">
                          {lastInvoice.invoiceNumber} · {lastInvoice.customerName}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLastInvoice(null)}
                      className="text-emerald-700 hover:text-emerald-950 p-1"
                      aria-label="إغلاق"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Total / Paid / Remaining Summary */}
                  <div className="grid grid-cols-3 gap-2 bg-white border border-emerald-200 rounded-lg p-2.5 text-center">
                    <div>
                      <div className="text-[11px] text-slate-500">الإجمالي</div>
                      <div className="text-xs font-bold font-mono-num text-slate-900 mt-0.5">
                        {formatCurrency(lastInvoice.total, currency)}
                      </div>
                    </div>
                    <div className="border-x border-emerald-100 px-1">
                      <div className="text-[11px] text-slate-500">المدفوع</div>
                      <div className="text-xs font-bold font-mono-num text-teal-700 mt-0.5">
                        {formatCurrency(paid, currency)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">
                        {remaining < 0
                          ? 'الباقي للعميل'
                          : remaining > 0
                          ? 'المتبقي عليه'
                          : 'المتبقي'}
                      </div>
                      <div
                        className={`text-xs font-bold font-mono-num mt-0.5 ${
                          remaining > 0
                            ? 'text-red-600'
                            : remaining < 0
                            ? 'text-emerald-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {formatCurrency(Math.abs(remaining), currency)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewInvoice(lastInvoice)}
                      className="inline-flex items-center justify-center gap-1 px-2 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>معاينة</span>
                    </button>
                    <button
                      type="button"
                      disabled={isExportingPdf}
                      onClick={() => handleDownloadPdf(lastInvoice)}
                      className="inline-flex items-center justify-center gap-1 px-2 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportInvoiceToExcel(lastInvoice, currency)}
                      className="inline-flex items-center justify-center gap-1 px-2 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrintInvoice(lastInvoice)}
                      className="inline-flex items-center justify-center gap-1 px-2 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>طباعة</span>
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Cash Register Terminal Card */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              {/* Terminal Top Header */}
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-teal-700" />
                  <h2 className="text-sm font-bold text-slate-900">
                    إيصال البيع الحالي
                  </h2>
                  {cart.length > 0 && (
                    <span className="text-xs font-mono-num text-slate-500">
                      ({cart.length} صنف · {totalUnitsInCart})
                    </span>
                  )}
                </div>

                {cart.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleHoldCurrentOrder}
                      title="تعليق الفاتورة مؤقتاً"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-900 px-2 py-1 rounded hover:bg-amber-50"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>تعليق</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => commitCart([])}
                      className="text-xs font-medium text-red-600 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50"
                    >
                      تفريغ
                    </button>
                  </div>
                )}
              </div>

              {/* Cart Items List */}
              {cart.length === 0 ? (
                <div className="p-10 text-center">
                  <Receipt className="w-10 h-10 text-slate-200 mx-auto mb-2.5" />
                  <p className="text-sm font-semibold text-slate-700">
                    سلة المبيعات فارغة
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    انقر على أي صنف أو امسح الباركود لبدء الفاتورة
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[290px] overflow-y-auto">
                  {cart.map((item) => (
                    <div
                      key={item.productId}
                      className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors duration-200 ${
                        lastScannedProductId === item.productId
                          ? 'bg-teal-50/90'
                          : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {item.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono-num mt-0.5 flex items-center gap-1.5">
                          <span>
                            {formatCurrency(item.unitPrice, currency)} / {item.unitName}
                          </span>
                          <span>·</span>
                          <span className="font-bold text-slate-800">
                            {formatCurrency(item.unitPrice * item.quantity, currency)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(
                              item.productId,
                              Number((item.quantity - 1).toFixed(3))
                            )
                          }
                          className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded-md hover:bg-slate-100 text-slate-700"
                          aria-label="إنقاص الكمية"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={item.allowDecimals ? '0.01' : '1'}
                          step={item.allowDecimals ? '0.01' : '1'}
                          max={item.maxStock}
                          value={item.quantity}
                          onChange={(e) => {
                            const parsed = item.allowDecimals
                              ? parseFloat(e.target.value || '0')
                              : parseInt(e.target.value || '1', 10);
                            updateCartQty(
                              item.productId,
                              Number.isNaN(parsed) ? 1 : parsed
                            );
                          }}
                          className="w-13 text-center py-1 text-xs font-mono-num border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(
                              item.productId,
                              Number((item.quantity + 1).toFixed(3))
                            )
                          }
                          disabled={item.quantity >= item.maxStock}
                          className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded-md hover:bg-slate-100 text-slate-700 disabled:opacity-40"
                          aria-label="زيادة الكمية"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                          aria-label="حذف الصنف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Customer, Discount & Payment Calculator */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
                {/* Customer Name */}
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="اسم العميل (اختياري — افتراضي: عميل نقدي)"
                    className="w-full pr-8 pl-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                {/* Discount + Paid Input */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        الخصم
                      </label>
                      <div className="flex items-center border border-slate-200 rounded bg-white overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setDiscountMode('amount')}
                          className={`px-1.5 py-0.5 text-[10px] font-bold ${
                            discountMode === 'amount'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-500'
                          }`}
                        >
                          {currency}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiscountMode('percent')}
                          className={`px-1.5 py-0.5 text-[10px] font-bold ${
                            discountMode === 'percent'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-500'
                          }`}
                        >
                          <Percent className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder="0"
                      className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                        <Banknote className="w-3 h-3 text-teal-700" />
                        <span>المدفوع</span>
                      </label>
                      {grandTotal > 0 && (
                        <button
                          type="button"
                          onClick={() => setPaidInput(String(grandTotal))}
                          className="text-[10px] font-semibold text-teal-700 hover:underline"
                        >
                          المبلغ كامل
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={paidInput}
                      onChange={(e) => setPaidInput(e.target.value)}
                      placeholder={grandTotal.toFixed(2)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>

                {/* Quick Cash Denomination Chips */}
                {grandTotal > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[50, 100, 200, 500].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => addQuickCash(val)}
                        className="flex-1 py-1 text-[11px] font-mono-num font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-400 rounded-md transition-colors"
                      >
                        +{val}
                      </button>
                    ))}
                  </div>
                )}

                {/* Subtotal & Discount Breakdown */}
                <div className="space-y-1 pt-2 border-t border-slate-200 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>المجموع الفرعي</span>
                    <span className="font-mono-num">
                      {formatCurrency(subtotal, currency)}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-red-600 font-medium">
                      <span>
                        قيمة الخصم
                        {discountMode === 'percent' ? ` (${discountInput}%)` : ''}
                      </span>
                      <span className="font-mono-num">
                        - {formatCurrency(discountAmount, currency)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* High-Contrast Dark Terminal Checkout Block */}
              <div className="p-4 bg-slate-900 text-white space-y-3">
                {/* Always-visible Total / Paid / Remaining Grid */}
                <div className="grid grid-cols-3 gap-2 bg-slate-800/80 border border-slate-700/80 rounded-lg p-2.5 text-center">
                  <div>
                    <div className="text-[11px] text-slate-400">الإجمالي</div>
                    <div className="text-sm font-bold font-mono-num text-white mt-0.5">
                      {formatCurrency(grandTotal, currency)}
                    </div>
                  </div>
                  <div className="border-x border-slate-700 px-1">
                    <div className="text-[11px] text-slate-400">المدفوع</div>
                    <div className="text-sm font-bold font-mono-num text-teal-400 mt-0.5">
                      {formatCurrency(paidAmount, currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">
                      {remainingAmount < 0
                        ? 'الباقي للعميل'
                        : remainingAmount > 0
                        ? 'المتبقي عليه'
                        : 'المتبقي'}
                    </div>
                    <div
                      className={`text-sm font-bold font-mono-num mt-0.5 ${
                        remainingAmount > 0
                          ? 'text-amber-400'
                          : remainingAmount < 0
                          ? 'text-emerald-400'
                          : 'text-slate-200'
                      }`}
                    >
                      {formatCurrency(Math.abs(remainingAmount), currency)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={() => handleCheckout(false)}
                    className="col-span-2 py-2.5 px-3 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                  >
                    إتمام البيع (F9)
                  </button>
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={() => handleCheckout(true)}
                    title="إتمام البيع وطباعة الفاتورة فوراً"
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>بيع وطباعة</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Session Recent Invoices View */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                فواتير المبيعات الصادرة
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                تنزيل سريع بصيغة PDF أو Excel أو إعادة الطباعة
              </p>
            </div>
            <span className="text-xs font-mono-num text-slate-600">
              الإجمالي: {formatNumber(invoices.length)} فاتورة
            </span>
          </div>

          {invoices.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              لم تصدر فواتير مبيعات بعد. عند إتمام أي عملية بيع من شاشة الكاشير ستظهر هنا فوراً.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">رقم الفاتورة</th>
                    <th className="py-3 px-4">التاريخ والوقت</th>
                    <th className="py-3 px-4">العميل</th>
                    <th className="py-3 px-4 text-center">الأصناف</th>
                    <th className="py-3 px-4 text-left">الإجمالي</th>
                    <th className="py-3 px-4 text-left">المدفوع</th>
                    <th className="py-3 px-4 text-left">المتبقي</th>
                    <th className="py-3 px-4 text-left">معاينة وتصدير</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => {
                    const { paid, remaining } = getInvoicePaymentNumbers(inv);
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(inv.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-slate-800">
                          {inv.customerName}
                        </td>
                        <td className="py-3 px-4 text-center font-mono-num text-slate-700">
                          {inv.items.length}
                        </td>
                        <td className="py-3 px-4 text-left font-mono-num font-bold text-slate-900 whitespace-nowrap">
                          {formatCurrency(inv.total, currency)}
                        </td>
                        <td className="py-3 px-4 text-left font-mono-num font-semibold text-teal-700 whitespace-nowrap">
                          {formatCurrency(paid, currency)}
                        </td>
                        <td className="py-3 px-4 text-left font-mono-num font-semibold whitespace-nowrap">
                          <span
                            className={
                              remaining > 0
                                ? 'text-red-600'
                                : remaining < 0
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }
                          >
                            {remaining < 0 ? 'باقي للعميل: ' : ''}
                            {formatCurrency(Math.abs(remaining), currency)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-left">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 whitespace-nowrap shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>معاينة</span>
                            </button>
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
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>طباعة</span>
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
      )}

      {/* Invoice Preview Modal (opens automatically upon sale completion or on click) */}
      {previewInvoice && (() => {
        const { paid, remaining } = getInvoicePaymentNumbers(previewInvoice);
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
            onClick={closePreviewModal}
          >
            <div
              className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Top Bar */}
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center">
                    <Receipt className="w-4 h-4 text-teal-700" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      معاينة الفاتورة
                    </h3>
                    <p className="text-xs text-emerald-700 font-medium">
                      تم حفظ الفاتورة وتحديث المخزون والخزنة
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closePreviewModal}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg"
                  aria-label="إغلاق المعاينة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Printable-Style Invoice Sheet Preview */}
              <div className="p-5 overflow-y-auto space-y-5 bg-slate-50/40">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
                  {/* Invoice Brand & Metadata */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                      <div className="text-lg font-bold text-slate-900">
                        الميزان — فاتورة مبيعات
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        إيصال نقطة البيع المعتمد
                      </div>
                    </div>

                    <div className="text-xs space-y-1 sm:text-left">
                      <div className="font-mono-num font-bold text-slate-900 text-sm">
                        {previewInvoice.invoiceNumber}
                      </div>
                      <div className="text-slate-500">
                        {formatDateTime(previewInvoice.createdAt)}
                      </div>
                      <div className="text-slate-700 font-semibold">
                        العميل: {previewInvoice.customerName}
                      </div>
                    </div>
                  </div>

                  {/* Items Table */}
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-xs text-right border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <th className="py-2.5 px-3 text-center w-10">م</th>
                          <th className="py-2.5 px-3">الصنف</th>
                          <th className="py-2.5 px-3 text-center">الكمية</th>
                          <th className="py-2.5 px-3 text-left">سعر الوحدة</th>
                          <th className="py-2.5 px-3 text-left">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {previewInvoice.items.map((item, idx) => (
                          <tr key={`${item.productId}-${idx}`}>
                            <td className="py-2.5 px-3 text-center font-mono-num text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono-num">
                                {item.code}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono-num text-slate-700 whitespace-nowrap">
                              {item.quantity} {item.unitName}
                            </td>
                            <td className="py-2.5 px-3 text-left font-mono-num text-slate-700 whitespace-nowrap">
                              {formatCurrency(item.unitPrice, currency)}
                            </td>
                            <td className="py-2.5 px-3 text-left font-mono-num font-bold text-slate-900 whitespace-nowrap">
                              {formatCurrency(item.lineTotal, currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Subtotal & Discount */}
                  <div className="space-y-1.5 text-xs border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>المجموع الفرعي</span>
                      <span className="font-mono-num font-semibold">
                        {formatCurrency(previewInvoice.subtotal, currency)}
                      </span>
                    </div>
                    {previewInvoice.discount > 0 && (
                      <div className="flex items-center justify-between text-red-600 font-medium">
                        <span>الخصم</span>
                        <span className="font-mono-num">
                          - {formatCurrency(previewInvoice.discount, currency)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Prominent Total / Paid / Remaining Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div className="bg-slate-900 text-white rounded-lg p-3.5">
                      <div className="text-[11px] text-slate-300">
                        الإجمالي النهائي
                      </div>
                      <div className="text-lg font-bold font-mono-num mt-1">
                        {formatCurrency(previewInvoice.total, currency)}
                      </div>
                    </div>

                    <div className="bg-teal-50 border border-teal-200 rounded-lg p-3.5">
                      <div className="text-[11px] text-teal-800 font-medium">
                        المدفوع
                      </div>
                      <div className="text-lg font-bold font-mono-num text-teal-900 mt-1">
                        {formatCurrency(paid, currency)}
                      </div>
                    </div>

                    <div
                      className={`border rounded-lg p-3.5 ${
                        remaining > 0
                          ? 'bg-red-50 border-red-200'
                          : remaining < 0
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div
                        className={`text-[11px] font-medium ${
                          remaining > 0
                            ? 'text-red-700'
                            : remaining < 0
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {remaining < 0
                          ? 'المتبقي (الباقي للعميل)'
                          : remaining > 0
                          ? 'المتبقي على العميل'
                          : 'المتبقي (مسدد بالكامل)'}
                      </div>
                      <div
                        className={`text-lg font-bold font-mono-num mt-1 ${
                          remaining > 0
                            ? 'text-red-700'
                            : remaining < 0
                            ? 'text-emerald-800'
                            : 'text-slate-900'
                        }`}
                      >
                        {formatCurrency(Math.abs(remaining), currency)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Action Footer */}
              <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={() => handleDownloadPdf(previewInvoice)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>تنزيل PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportInvoiceToExcel(previewInvoice, currency)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>تنزيل Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onPrintInvoice(previewInvoice)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة الفاتورة</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={closePreviewModal}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  فاتورة جديدة / إغلاق
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
