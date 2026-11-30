export type ActivePage =
  | 'home'
  | 'pos'
  | 'products'
  | 'warehouses'
  | 'units'
  | 'invoices'
  | 'returns'
  | 'treasury';

export interface Warehouse {
  id: string;
  name: string;
  location?: string;
  manager?: string;
  isDefault?: boolean;
  createdAt: string;
}

export interface WarehouseTransferItem {
  productId: string;
  code: string;
  name: string;
  unitName?: string;
  quantity: number;
}

export interface WarehouseTransfer {
  id: string;
  transferNumber: string;
  fromWarehouseId: string;
  fromWarehouseName: string;
  toWarehouseId: string;
  toWarehouseName: string;
  items: WarehouseTransferItem[];
  notes?: string;
  createdAt: string;
}

export interface ProductCategory {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface UnitOfMeasure {
  id: string;
  name: string;
  symbol: string;
  allowDecimals: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  code: string;
  barcode: string;
  name: string;
  description: string;
  categoryId?: string;
  unitId?: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  warehouseStocks?: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  code: string;
  barcode: string;
  name: string;
  unitName: string;
  allowDecimals: boolean;
  unitPrice: number;
  purchasePrice: number;
  quantity: number;
  maxStock: number;
}

export interface InvoiceItem {
  productId: string;
  code: string;
  barcode: string;
  name: string;
  unitName?: string;
  unitPrice: number;
  purchasePrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  total: number;
  paidAmount?: number;
  remainingAmount?: number;
  warehouseId?: string;
  warehouseName?: string;
  createdAt: string;
}

export interface ReturnItem {
  productId: string;
  code: string;
  barcode: string;
  name: string;
  unitName?: string;
  unitPrice: number;
  quantity: number;
  lineRefund: number;
}

export interface SaleReturn {
  id: string;
  returnNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  items: ReturnItem[];
  totalRefund: number;
  reason: string;
  warehouseId?: string;
  warehouseName?: string;
  createdAt: string;
}

export type TreasuryTransactionType =
  | 'sale_income'       // مستلم من مبيعات نقطة البيع
  | 'manual_income'     // مستلم يدوي (إيداع / تحصيل)
  | 'product_purchase'  // مشتريات منتجات (يخصم تلقائياً عند الضغط على شراء)
  | 'sale_return'       // مرتجع مبيعات (يخصم تلقائياً عند تسجيل مرتجع)
  | 'manual_expense';   // مصروفات يدوية

export interface TreasuryTransaction {
  id: string;
  type: TreasuryTransactionType;
  direction: 'in' | 'out';
  amount: number;
  description: string;
  reference?: string; // invoiceNumber, returnNumber, or product code
  quantity?: number;
  unitCost?: number;
  createdAt: string;
}

export interface PrintBarcodeRequest {
  items: Array<{
    product: Product;
    copies: number;
  }>;
  triggerId: number;
}
