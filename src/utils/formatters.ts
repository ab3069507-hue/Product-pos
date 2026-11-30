export function formatCurrency(amount: number, currency = 'ج.م'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-US');
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('ar-EG', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

/**
 * Generates a valid 13-digit EAN-13 barcode with correct check digit.
 */
export function generateEAN13(): string {
  // Use prefix 622 (Egypt GS1) or 200 (internal store prefix)
  let digits = '200';
  for (let i = 0; i < 9; i++) {
    digits += Math.floor(Math.random() * 10).toString();
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const num = parseInt(digits[i], 10);
    sum += i % 2 === 0 ? num : num * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${digits}${checkDigit}`;
}

/**
 * Generates a readable product SKU/code like PRD-1042
 */
export function generateProductCode(existingCodes: string[]): string {
  const existingSet = new Set(existingCodes.map((c) => c.toUpperCase()));
  for (let attempt = 0; attempt < 100; attempt++) {
    const num = 1000 + Math.floor(Math.random() * 9000);
    const candidate = `PRD-${num}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }
  return `PRD-${Date.now().toString().slice(-6)}`;
}

/**
 * Generates sequential or timestamped invoice number
 */
export function generateInvoiceNumber(existingCount: number): string {
  const seq = String(existingCount + 1).padStart(4, '0');
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `INV-${datePart}-${seq}`;
}

export function generateReturnNumber(existingCount: number): string {
  const seq = String(existingCount + 1).padStart(4, '0');
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `RET-${datePart}-${seq}`;
}

export function generateTransferNumber(existingCount: number): string {
  const seq = String(existingCount + 1).padStart(4, '0');
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `TRF-${datePart}-${seq}`;
}

export function getProductWarehouseStock(
  product: { warehouseStocks?: Record<string, number> },
  warehouseId: string
): number {
  if (!product.warehouseStocks) return 0;
  return Number((product.warehouseStocks[warehouseId] || 0).toFixed(3));
}

export function getProductAllocatedStock(product: {
  stock: number;
  warehouseStocks?: Record<string, number>;
}): number {
  if (!product.warehouseStocks) return 0;
  const sum = Object.values(product.warehouseStocks).reduce(
    (acc, qty) => acc + (Number.isFinite(qty) && qty > 0 ? qty : 0),
    0
  );
  return Number(Math.min(product.stock, sum).toFixed(3));
}

export function getProductUnassignedStock(product: {
  stock: number;
  warehouseStocks?: Record<string, number>;
}): number {
  const allocated = getProductAllocatedStock(product);
  return Math.max(0, Number((product.stock - allocated).toFixed(3)));
}

