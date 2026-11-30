import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Product,
  ProductCategory,
  UnitOfMeasure,
  Warehouse,
  WarehouseTransfer,
  WarehouseTransferItem,
  Invoice,
  InvoiceItem,
  SaleReturn,
  ReturnItem,
  TreasuryTransaction,
} from '../types/store';
import {
  generateEAN13,
  generateInvoiceNumber,
  generateReturnNumber,
  generateTransferNumber,
  getProductUnassignedStock,
} from '../utils/formatters';

const STORAGE_KEYS = {
  PRODUCTS: 'almeezan_products_v2',
  CATEGORIES: 'almeezan_categories_v2',
  UNITS: 'almeezan_units_v2',
  WAREHOUSES: 'almeezan_warehouses_v2',
  TRANSFERS: 'almeezan_transfers_v2',
  INVOICES: 'almeezan_invoices_v2',
  RETURNS: 'almeezan_returns_v2',
  TREASURY: 'almeezan_treasury_v2',
  CURRENCY: 'almeezan_currency_v1',
};

const LEGACY_KEYS = [
  'almeezan_initialized_v1',
  'almeezan_products_v1',
  'almeezan_invoices_v1',
  'almeezan_treasury_v1',
];

const WIPE_VERSION_KEY = 'almeezan_system_wipe_v20261130';

function ensureSystemWipeOnce() {
  try {
    if (typeof window === 'undefined') return;
    if (!localStorage.getItem(WIPE_VERSION_KEY)) {
      Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
      LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(WIPE_VERSION_KEY, '1');
    }
  } catch {
    // Ignore storage errors
  }
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function useStore() {
  ensureSystemWipeOnce();

  useEffect(() => {
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
  }, []);

  const [products, setProducts] = useState<Product[]>(() =>
    readStorage<Product[]>(STORAGE_KEYS.PRODUCTS, [])
  );

  const [categories, setCategories] = useState<ProductCategory[]>(() =>
    readStorage<ProductCategory[]>(STORAGE_KEYS.CATEGORIES, [])
  );

  const [units, setUnits] = useState<UnitOfMeasure[]>(() =>
    readStorage<UnitOfMeasure[]>(STORAGE_KEYS.UNITS, [])
  );

  const [warehouses, setWarehouses] = useState<Warehouse[]>(() =>
    readStorage<Warehouse[]>(STORAGE_KEYS.WAREHOUSES, [])
  );

  const [transfers, setTransfers] = useState<WarehouseTransfer[]>(() =>
    readStorage<WarehouseTransfer[]>(STORAGE_KEYS.TRANSFERS, [])
  );

  const [invoices, setInvoices] = useState<Invoice[]>(() =>
    readStorage<Invoice[]>(STORAGE_KEYS.INVOICES, [])
  );

  const [returns, setReturns] = useState<SaleReturn[]>(() =>
    readStorage<SaleReturn[]>(STORAGE_KEYS.RETURNS, [])
  );

  const [treasury, setTreasury] = useState<TreasuryTransaction[]>(() =>
    readStorage<TreasuryTransaction[]>(STORAGE_KEYS.TREASURY, [])
  );

  const [currency, setCurrency] = useState<string>(() =>
    localStorage.getItem(STORAGE_KEYS.CURRENCY) || 'ج.م'
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.UNITS, JSON.stringify(units));
  }, [units]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WAREHOUSES, JSON.stringify(warehouses));
  }, [warehouses]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TRANSFERS, JSON.stringify(transfers));
  }, [transfers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(invoices));
  }, [invoices]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.RETURNS, JSON.stringify(returns));
  }, [returns]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TREASURY, JSON.stringify(treasury));
  }, [treasury]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CURRENCY, currency);
  }, [currency]);

  const treasurySummary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const tx of treasury) {
      if (tx.direction === 'in') totalIn += tx.amount;
      else totalOut += tx.amount;
    }
    return {
      totalIn,
      totalOut,
      balance: totalIn - totalOut,
    };
  }, [treasury]);

  // Categories CRUD
  const addCategory = useCallback(
    (name: string, description = ''): ProductCategory => {
      const cat: ProductCategory = {
        id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        description: description.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      setCategories((prev) => [cat, ...prev]);
      return cat;
    },
    []
  );

  const updateCategory = useCallback(
    (id: string, name: string, description = '') => {
      setCategories((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, name: name.trim(), description: description.trim() || undefined }
            : c
        )
      );
    },
    []
  );

  const deleteCategory = useCallback((id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    setProducts((prev) =>
      prev.map((p) => (p.categoryId === id ? { ...p, categoryId: undefined } : p))
    );
  }, []);

  // Units of Measurement CRUD
  const addUnit = useCallback(
    (name: string, symbol: string, allowDecimals: boolean): UnitOfMeasure => {
      const unit: UnitOfMeasure = {
        id: `unit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        symbol: symbol.trim() || name.trim(),
        allowDecimals,
        createdAt: new Date().toISOString(),
      };
      setUnits((prev) => [unit, ...prev]);
      return unit;
    },
    []
  );

  const updateUnit = useCallback(
    (id: string, name: string, symbol: string, allowDecimals: boolean) => {
      setUnits((prev) =>
        prev.map((u) =>
          u.id === id
            ? {
                ...u,
                name: name.trim(),
                symbol: symbol.trim() || name.trim(),
                allowDecimals,
              }
            : u
        )
      );
    },
    []
  );

  const deleteUnit = useCallback((id: string) => {
    setUnits((prev) => prev.filter((u) => u.id !== id));
    setProducts((prev) =>
      prev.map((p) => (p.unitId === id ? { ...p, unitId: undefined } : p))
    );
  }, []);

  const seedCommonUnits = useCallback(() => {
    const nowIso = new Date().toISOString();
    const presets: Array<{ name: string; symbol: string; allowDecimals: boolean }> = [
      { name: 'قطعة', symbol: 'ق', allowDecimals: false },
      { name: 'علبة', symbol: 'علبة', allowDecimals: false },
      { name: 'كرتونة', symbol: 'كرتونة', allowDecimals: false },
      { name: 'كيلوجرام', symbol: 'كجم', allowDecimals: true },
      { name: 'جرام', symbol: 'جم', allowDecimals: true },
      { name: 'لتر', symbol: 'لتر', allowDecimals: true },
      { name: 'متر', symbol: 'م', allowDecimals: true },
    ];
    setUnits((prev) => {
      const existingNames = new Set(prev.map((u) => u.name));
      const toAdd: UnitOfMeasure[] = presets
        .filter((p) => !existingNames.has(p.name))
        .map((p, idx) => ({
          id: `unit-${Date.now()}-${idx}`,
          name: p.name,
          symbol: p.symbol,
          allowDecimals: p.allowDecimals,
          createdAt: nowIso,
        }));
      return [...prev, ...toAdd];
    });
  }, []);

  // Warehouses CRUD & Stock Distribution / Transfer
  const addWarehouse = useCallback(
    (
      name: string,
      location = '',
      manager = '',
      isDefault = false
    ): Warehouse => {
      const shouldBeDefault = isDefault || warehouses.length === 0;
      const wh: Warehouse = {
        id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        location: location.trim() || undefined,
        manager: manager.trim() || undefined,
        isDefault: shouldBeDefault,
        createdAt: new Date().toISOString(),
      };
      setWarehouses((prev) => {
        const base = shouldBeDefault
          ? prev.map((w) => ({ ...w, isDefault: false }))
          : prev;
        return [wh, ...base];
      });
      return wh;
    },
    [warehouses.length]
  );

  const updateWarehouse = useCallback(
    (
      id: string,
      updates: {
        name?: string;
        location?: string;
        manager?: string;
        isDefault?: boolean;
      }
    ) => {
      setWarehouses((prev) =>
        prev.map((w) => {
          if (w.id === id) {
            return {
              ...w,
              name: updates.name !== undefined ? updates.name.trim() : w.name,
              location:
                updates.location !== undefined
                  ? updates.location.trim() || undefined
                  : w.location,
              manager:
                updates.manager !== undefined
                  ? updates.manager.trim() || undefined
                  : w.manager,
              isDefault:
                updates.isDefault !== undefined ? updates.isDefault : w.isDefault,
            };
          }
          return updates.isDefault ? { ...w, isDefault: false } : w;
        })
      );
    },
    []
  );

  const deleteWarehouse = useCallback((id: string) => {
    setWarehouses((prev) => {
      const remaining = prev.filter((w) => w.id !== id);
      if (remaining.length > 0 && !remaining.some((w) => w.isDefault)) {
        remaining[0] = { ...remaining[0], isDefault: true };
      }
      return remaining;
    });
    setProducts((prev) =>
      prev.map((p) => {
        if (!p.warehouseStocks || !(id in p.warehouseStocks)) return p;
        const nextMap = { ...p.warehouseStocks };
        delete nextMap[id];
        return { ...p, warehouseStocks: nextMap };
      })
    );
  }, []);

  const distributeWarehouseStock = useCallback(
    (
      allocations: Array<{
        productId: string;
        warehouseStocks: Record<string, number>;
      }>
    ) => {
      const nowIso = new Date().toISOString();
      const mapByProd = new Map(allocations.map((a) => [a.productId, a.warehouseStocks]));
      setProducts((prev) =>
        prev.map((prod) => {
          const nextStocks = mapByProd.get(prod.id);
          if (!nextStocks) return prod;
          const sanitized: Record<string, number> = {};
          let runningSum = 0;
          for (const [whId, qty] of Object.entries(nextStocks)) {
            const safeQty = Math.max(0, Number((qty || 0).toFixed(3)));
            if (safeQty <= 0) continue;
            const remainingCap = Math.max(
              0,
              Number((prod.stock - runningSum).toFixed(3))
            );
            const clamped = Math.min(safeQty, remainingCap);
            if (clamped > 0) {
              sanitized[whId] = clamped;
              runningSum = Number((runningSum + clamped).toFixed(3));
            }
          }
          return {
            ...prod,
            warehouseStocks: sanitized,
            updatedAt: nowIso,
          };
        })
      );
    },
    []
  );

  const distributeAllUnassignedToWarehouse = useCallback(
    (warehouseId: string): number => {
      const targetWh = warehouses.find((w) => w.id === warehouseId);
      if (!targetWh) return 0;

      const nowIso = new Date().toISOString();
      let distributedProducts = 0;

      setProducts((prev) =>
        prev.map((prod) => {
          const unassigned = getProductUnassignedStock(prod);
          if (unassigned <= 0) return prod;
          distributedProducts += 1;
          const currentMap = prod.warehouseStocks ? { ...prod.warehouseStocks } : {};
          currentMap[warehouseId] = Number(
            ((currentMap[warehouseId] || 0) + unassigned).toFixed(3)
          );
          return {
            ...prod,
            warehouseStocks: currentMap,
            updatedAt: nowIso,
          };
        })
      );

      return distributedProducts;
    },
    [warehouses]
  );

  const transferBetweenWarehouses = useCallback(
    (
      fromWarehouseId: string,
      toWarehouseId: string,
      requestedItems: Array<{ productId: string; quantity: number }>,
      notes = ''
    ): WarehouseTransfer | null => {
      if (!fromWarehouseId || !toWarehouseId || fromWarehouseId === toWarehouseId) {
        return null;
      }
      const fromWh = warehouses.find((w) => w.id === fromWarehouseId);
      const toWh = warehouses.find((w) => w.id === toWarehouseId);
      if (!fromWh || !toWh) return null;

      const transferItems: WarehouseTransferItem[] = [];
      const qtyByProduct: Record<string, number> = {};

      for (const req of requestedItems) {
        if (req.quantity <= 0) continue;
        const prod = products.find((p) => p.id === req.productId);
        if (!prod) continue;
        const availableInSource = prod.warehouseStocks?.[fromWarehouseId] || 0;
        const qty = Number(
          Math.min(req.quantity, Math.max(0, availableInSource)).toFixed(3)
        );
        if (qty <= 0) continue;
        const unitObj = prod.unitId ? units.find((u) => u.id === prod.unitId) : undefined;
        qtyByProduct[prod.id] = qty;
        transferItems.push({
          productId: prod.id,
          code: prod.code,
          name: prod.name,
          unitName: unitObj ? unitObj.name : 'قطعة',
          quantity: qty,
        });
      }

      if (transferItems.length === 0) return null;

      const nowIso = new Date().toISOString();
      const newTransfer: WarehouseTransfer = {
        id: `trf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        transferNumber: generateTransferNumber(transfers.length),
        fromWarehouseId: fromWh.id,
        fromWarehouseName: fromWh.name,
        toWarehouseId: toWh.id,
        toWarehouseName: toWh.name,
        items: transferItems,
        notes: notes.trim() || undefined,
        createdAt: nowIso,
      };

      setProducts((prev) =>
        prev.map((prod) => {
          const moveQty = qtyByProduct[prod.id];
          if (!moveQty) return prod;
          const nextMap = { ...(prod.warehouseStocks || {}) };
          const nextFrom = Math.max(
            0,
            Number(((nextMap[fromWarehouseId] || 0) - moveQty).toFixed(3))
          );
          if (nextFrom > 0) nextMap[fromWarehouseId] = nextFrom;
          else delete nextMap[fromWarehouseId];
          nextMap[toWarehouseId] = Number(
            ((nextMap[toWarehouseId] || 0) + moveQty).toFixed(3)
          );
          return {
            ...prod,
            warehouseStocks: nextMap,
            updatedAt: nowIso,
          };
        })
      );

      setTransfers((prev) => [newTransfer, ...prev]);
      return newTransfer;
    },
    [warehouses, products, units, transfers.length]
  );

  const addProduct = useCallback(
    (
      data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
      options?: { recordInitialPurchase?: boolean; warehouseId?: string }
    ): Product => {
      const nowIso = new Date().toISOString();
      const targetWhId =
        options?.warehouseId ||
        warehouses.find((w) => w.isDefault)?.id ||
        warehouses[0]?.id;

      const warehouseStocks =
        data.warehouseStocks ??
        (targetWhId && data.stock > 0 ? { [targetWhId]: data.stock } : undefined);

      const newProduct: Product = {
        ...data,
        warehouseStocks,
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        barcode: data.barcode.trim() || generateEAN13(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setProducts((prev) => [newProduct, ...prev]);

      if (
        options?.recordInitialPurchase &&
        newProduct.stock > 0 &&
        newProduct.purchasePrice > 0
      ) {
        const totalCost = Number(
          (newProduct.stock * newProduct.purchasePrice).toFixed(2)
        );
        const purchaseTx: TreasuryTransaction = {
          id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'product_purchase',
          direction: 'out',
          amount: totalCost,
          description: `شراء رصيد افتتاحي: ${newProduct.name} (${newProduct.stock})`,
          reference: newProduct.code,
          quantity: newProduct.stock,
          unitCost: newProduct.purchasePrice,
          createdAt: nowIso,
        };
        setTreasury((prev) => [purchaseTx, ...prev]);
      }

      return newProduct;
    },
    [warehouses]
  );

  const updateProduct = useCallback(
    (id: string, updates: Partial<Omit<Product, 'id' | 'createdAt'>>) => {
      const nowIso = new Date().toISOString();
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...updates, updatedAt: nowIso } : p))
      );
    },
    []
  );

  const deleteProduct = useCallback((id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const purchaseProductStock = useCallback(
    (
      productId: string,
      quantity: number,
      unitPurchasePrice: number,
      warehouseId?: string
    ): { success: boolean; totalCost: number; productName: string } => {
      const target = products.find((p) => p.id === productId);
      if (!target || quantity <= 0 || unitPurchasePrice < 0) {
        return { success: false, totalCost: 0, productName: '' };
      }

      const totalCost = Number((quantity * unitPurchasePrice).toFixed(2));
      const nowIso = new Date().toISOString();
      const unitObj = units.find((u) => u.id === target.unitId);
      const unitLabel = unitObj ? unitObj.name : 'قطعة';
      const targetWhId =
        warehouseId ||
        warehouses.find((w) => w.isDefault)?.id ||
        warehouses[0]?.id;
      const targetWh = targetWhId
        ? warehouses.find((w) => w.id === targetWhId)
        : undefined;

      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          const nextMap = p.warehouseStocks ? { ...p.warehouseStocks } : {};
          if (targetWhId) {
            nextMap[targetWhId] = Number(
              ((nextMap[targetWhId] || 0) + quantity).toFixed(3)
            );
          }
          return {
            ...p,
            stock: Number((p.stock + quantity).toFixed(3)),
            warehouseStocks: targetWhId ? nextMap : p.warehouseStocks,
            purchasePrice: unitPurchasePrice,
            updatedAt: nowIso,
          };
        })
      );

      if (totalCost > 0) {
        const tx: TreasuryTransaction = {
          id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'product_purchase',
          direction: 'out',
          amount: totalCost,
          description: `شراء منتج: ${target.name} (${quantity} ${unitLabel} × ${unitPurchasePrice.toFixed(
            2
          )})${targetWh ? ` — ${targetWh.name}` : ''}`,
          reference: target.code,
          quantity,
          unitCost: unitPurchasePrice,
          createdAt: nowIso,
        };
        setTreasury((prev) => [tx, ...prev]);
      }

      return { success: true, totalCost, productName: target.name };
    },
    [products, units, warehouses]
  );

  const completeSale = useCallback(
    (
      items: InvoiceItem[],
      customerName: string,
      discount: number,
      paidAmount?: number,
      warehouseId?: string
    ): Invoice | null => {
      if (items.length === 0) return null;

      const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
      const safeDiscount = Math.max(0, Math.min(discount, subtotal));
      const total = Number((subtotal - safeDiscount).toFixed(2));
      const finalPaid =
        paidAmount !== undefined && Number.isFinite(paidAmount)
          ? Number(Math.max(0, paidAmount).toFixed(2))
          : total;
      const remainingAmount = Number((total - finalPaid).toFixed(2));
      const cashReceived = Number(Math.min(finalPaid, total).toFixed(2));

      const nowIso = new Date().toISOString();
      const invoiceNumber = generateInvoiceNumber(invoices.length);
      const selectedWh = warehouseId
        ? warehouses.find((w) => w.id === warehouseId)
        : undefined;

      const newInvoice: Invoice = {
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        invoiceNumber,
        customerName: customerName.trim() || 'عميل نقدي',
        items,
        subtotal: Number(subtotal.toFixed(2)),
        discount: Number(safeDiscount.toFixed(2)),
        total,
        paidAmount: finalPaid,
        remainingAmount,
        warehouseId: selectedWh?.id,
        warehouseName: selectedWh?.name,
        createdAt: nowIso,
      };

      setProducts((prev) =>
        prev.map((prod) => {
          const soldItem = items.find((it) => it.productId === prod.id);
          if (!soldItem) return prod;

          const newTotalStock = Math.max(
            0,
            Number((prod.stock - soldItem.quantity).toFixed(3))
          );

          let nextWarehouseStocks = prod.warehouseStocks
            ? { ...prod.warehouseStocks }
            : undefined;

          if (nextWarehouseStocks) {
            let remainingToDeduct = soldItem.quantity;

            // 1. Deduct from selected warehouse first if specified
            if (selectedWh && (nextWarehouseStocks[selectedWh.id] || 0) > 0) {
              const take = Math.min(
                nextWarehouseStocks[selectedWh.id],
                remainingToDeduct
              );
              const left = Number(
                (nextWarehouseStocks[selectedWh.id] - take).toFixed(3)
              );
              if (left > 0) nextWarehouseStocks[selectedWh.id] = left;
              else delete nextWarehouseStocks[selectedWh.id];
              remainingToDeduct = Number((remainingToDeduct - take).toFixed(3));
            }

            // 2. If not specified (or selected warehouse didn't cover all), consume unassigned first
            if (remainingToDeduct > 0) {
              const allocatedNow = Object.values(nextWarehouseStocks).reduce(
                (s, q) => s + q,
                0
              );
              const unassignedBefore = Math.max(
                0,
                Number((prod.stock - allocatedNow).toFixed(3))
              );
              const takeUnassigned = Math.min(unassignedBefore, remainingToDeduct);
              remainingToDeduct = Number(
                (remainingToDeduct - takeUnassigned).toFixed(3)
              );
            }

            // 3. Deduct any remaining shortfall from default/other warehouses so sum <= newTotalStock
            if (remainingToDeduct > 0) {
              const orderedIds = [
                ...warehouses.filter((w) => w.isDefault).map((w) => w.id),
                ...Object.keys(nextWarehouseStocks),
              ];
              const seen = new Set<string>();
              for (const whId of orderedIds) {
                if (seen.has(whId) || remainingToDeduct <= 0) continue;
                seen.add(whId);
                const avail = nextWarehouseStocks[whId] || 0;
                if (avail <= 0) continue;
                const take = Math.min(avail, remainingToDeduct);
                const left = Number((avail - take).toFixed(3));
                if (left > 0) nextWarehouseStocks[whId] = left;
                else delete nextWarehouseStocks[whId];
                remainingToDeduct = Number((remainingToDeduct - take).toFixed(3));
              }
            }
          }

          return {
            ...prod,
            stock: newTotalStock,
            warehouseStocks: nextWarehouseStocks,
            updatedAt: nowIso,
          };
        })
      );

      setInvoices((prev) => [newInvoice, ...prev]);

      if (cashReceived > 0) {
        const tx: TreasuryTransaction = {
          id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'sale_income',
          direction: 'in',
          amount: cashReceived,
          description: `مستلم فاتورة مبيعات (${newInvoice.customerName})`,
          reference: invoiceNumber,
          createdAt: nowIso,
        };
        setTreasury((prev) => [tx, ...prev]);
      }

      return newInvoice;
    },
    [invoices.length, warehouses]
  );

  const addTreasuryEntry = useCallback(
    (direction: 'in' | 'out', amount: number, description: string, reference?: string) => {
      if (amount <= 0 || !description.trim()) return;
      const tx: TreasuryTransaction = {
        id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: direction === 'in' ? 'manual_income' : 'manual_expense',
        direction,
        amount: Number(amount.toFixed(2)),
        description: description.trim(),
        reference: reference?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      setTreasury((prev) => [tx, ...prev]);
    },
    []
  );

  const deleteTreasuryEntry = useCallback((id: string) => {
    setTreasury((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const getReturnedMapForInvoice = useCallback(
    (invoiceId: string): Record<string, number> => {
      const map: Record<string, number> = {};
      for (const ret of returns) {
        if (ret.invoiceId !== invoiceId) continue;
        for (const item of ret.items) {
          map[item.productId] = Number(
            ((map[item.productId] || 0) + item.quantity).toFixed(3)
          );
        }
      }
      return map;
    },
    [returns]
  );

  const createReturn = useCallback(
    (
      invoiceId: string,
      requestedItems: Array<{ productId: string; quantity: number }>,
      reason: string
    ): SaleReturn | null => {
      const targetInvoice = invoices.find((inv) => inv.id === invoiceId);
      if (!targetInvoice) return null;

      const alreadyReturned = getReturnedMapForInvoice(invoiceId);
      const netRatio =
        targetInvoice.subtotal > 0
          ? targetInvoice.total / targetInvoice.subtotal
          : 1;

      const returnItems: ReturnItem[] = [];
      for (const req of requestedItems) {
        if (req.quantity <= 0) continue;
        const soldItem = targetInvoice.items.find(
          (it) => it.productId === req.productId
        );
        if (!soldItem) continue;

        const remaining = Number(
          (soldItem.quantity - (alreadyReturned[req.productId] || 0)).toFixed(3)
        );
        const qty = Math.min(req.quantity, Math.max(0, remaining));
        if (qty <= 0) continue;

        const effectiveUnitPrice = Number((soldItem.unitPrice * netRatio).toFixed(2));
        const lineRefund = Number((effectiveUnitPrice * qty).toFixed(2));
        returnItems.push({
          productId: soldItem.productId,
          code: soldItem.code,
          barcode: soldItem.barcode,
          name: soldItem.name,
          unitName: soldItem.unitName,
          unitPrice: effectiveUnitPrice,
          quantity: qty,
          lineRefund,
        });
      }

      if (returnItems.length === 0) return null;

      const totalRefund = Number(
        returnItems.reduce((sum, it) => sum + it.lineRefund, 0).toFixed(2)
      );
      const nowIso = new Date().toISOString();
      const returnNumber = generateReturnNumber(returns.length);
      const targetWhId =
        targetInvoice.warehouseId ||
        warehouses.find((w) => w.isDefault)?.id ||
        warehouses[0]?.id;
      const targetWh = targetWhId
        ? warehouses.find((w) => w.id === targetWhId)
        : undefined;

      const newReturn: SaleReturn = {
        id: `ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        returnNumber,
        invoiceId: targetInvoice.id,
        invoiceNumber: targetInvoice.invoiceNumber,
        customerName: targetInvoice.customerName,
        items: returnItems,
        totalRefund,
        reason: reason.trim() || 'مرتجع مبيعات',
        warehouseId: targetWh?.id,
        warehouseName: targetWh?.name,
        createdAt: nowIso,
      };

      setProducts((prev) =>
        prev.map((prod) => {
          const retItem = returnItems.find((it) => it.productId === prod.id);
          if (!retItem) return prod;
          const nextMap = prod.warehouseStocks ? { ...prod.warehouseStocks } : undefined;
          if (targetWhId && nextMap) {
            nextMap[targetWhId] = Number(
              ((nextMap[targetWhId] || 0) + retItem.quantity).toFixed(3)
            );
          }
          return {
            ...prod,
            stock: Number((prod.stock + retItem.quantity).toFixed(3)),
            warehouseStocks: nextMap,
            updatedAt: nowIso,
          };
        })
      );

      setReturns((prev) => [newReturn, ...prev]);

      if (totalRefund > 0) {
        const tx: TreasuryTransaction = {
          id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'sale_return',
          direction: 'out',
          amount: totalRefund,
          description: `مرتجع فاتورة ${targetInvoice.invoiceNumber} (${newReturn.reason})`,
          reference: returnNumber,
          createdAt: nowIso,
        };
        setTreasury((prev) => [tx, ...prev]);
      }

      return newReturn;
    },
    [invoices, returns.length, getReturnedMapForInvoice, warehouses]
  );

  const resetAllData = useCallback(() => {
    setProducts([]);
    setCategories([]);
    setUnits([]);
    setWarehouses([]);
    setTransfers([]);
    setInvoices([]);
    setReturns([]);
    setTreasury([]);
    localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
    localStorage.removeItem(STORAGE_KEYS.CATEGORIES);
    localStorage.removeItem(STORAGE_KEYS.UNITS);
    localStorage.removeItem(STORAGE_KEYS.WAREHOUSES);
    localStorage.removeItem(STORAGE_KEYS.TRANSFERS);
    localStorage.removeItem(STORAGE_KEYS.INVOICES);
    localStorage.removeItem(STORAGE_KEYS.RETURNS);
    localStorage.removeItem(STORAGE_KEYS.TREASURY);
  }, []);

  return {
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
  };
}
