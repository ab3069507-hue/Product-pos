import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { Invoice } from '../types/store';
import { formatDateTime } from './formatters';

/**
 * Export an invoice to a real RTL Arabic Excel (.xlsx) file
 */
export function exportInvoiceToExcel(invoice: Invoice, currency = 'ج.م'): void {
  const rows: (string | number)[][] = [
    ['فاتورة مبيعات — الميزان'],
    ['رقم الفاتورة', invoice.invoiceNumber, 'التاريخ', formatDateTime(invoice.createdAt)],
    ['اسم العميل', invoice.customerName || 'عميل نقدي', 'عدد الأصناف', invoice.items.length],
    [],
    ['م', 'كود المنتج', 'الباركود', 'اسم المنتج', 'الكمية', `سعر الوحدة (${currency})`, `الإجمالي (${currency})`],
  ];

  invoice.items.forEach((item, idx) => {
    rows.push([
      idx + 1,
      item.code,
      item.barcode,
      item.name,
      item.quantity,
      Number(item.unitPrice.toFixed(2)),
      Number(item.lineTotal.toFixed(2)),
    ]);
  });

  const paid = invoice.paidAmount ?? invoice.total;
  const remaining = invoice.remainingAmount ?? Number((invoice.total - paid).toFixed(2));
  const remainingLabel =
    remaining < 0
      ? `الباقي للعميل (${currency})`
      : remaining > 0
      ? `المتبقي على العميل (${currency})`
      : `المتبقي (${currency})`;

  rows.push([]);
  rows.push(['', '', '', '', '', 'المجموع الفرعي', Number(invoice.subtotal.toFixed(2))]);
  rows.push(['', '', '', '', '', 'الخصم', Number(invoice.discount.toFixed(2))]);
  rows.push(['', '', '', '', '', `الإجمالي النهائي (${currency})`, Number(invoice.total.toFixed(2))]);
  rows.push(['', '', '', '', '', `المدفوع (${currency})`, Number(paid.toFixed(2))]);
  rows.push(['', '', '', '', '', remainingLabel, Number(Math.abs(remaining).toFixed(2))]);

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 18 },
    { wch: 30 },
    { wch: 10 },
    { wch: 16 },
    { wch: 18 },
  ];

  // Enable right-to-left worksheet view in Excel
  worksheet['!views'] = [{ rightToLeft: true }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'فاتورة المبيعات');
  XLSX.writeFile(workbook, `${invoice.invoiceNumber}.xlsx`);
}

/**
 * Renders an RTL Arabic invoice onto a high-DPI HTML5 Canvas (using browser native Arabic shaping)
 * and saves it as a downloadable A4 PDF file via jsPDF.
 */
export async function exportInvoiceToPDF(invoice: Invoice, currency = 'ج.م'): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const pageWidthPx = 1240; // A4 width at ~150 DPI
  const paddingX = 72;
  const contentWidth = pageWidthPx - paddingX * 2;
  const rowHeight = 56;
  const headerBlockHeight = 320;
  const footerBlockHeight = 330;
  const tableHeaderHeight = 54;
  const minPageHeightPx = 1754; // Standard A4 ratio
  const calculatedHeight =
    headerBlockHeight + tableHeaderHeight + invoice.items.length * rowHeight + footerBlockHeight + 120;
  const canvasHeightPx = Math.max(minPageHeightPx, calculatedHeight);

  const canvas = document.createElement('canvas');
  canvas.width = pageWidthPx;
  canvas.height = canvasHeightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // White paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, pageWidthPx, canvasHeightPx);

  // Top accent strip
  ctx.fillStyle = '#0F766E';
  ctx.fillRect(0, 0, pageWidthPx, 14);

  // Set RTL text mode
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';

  // Header Title (Right aligned in RTL)
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 40px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('فاتورة مبيعات', pageWidthPx - paddingX, 92);

  ctx.fillStyle = '#475569';
  ctx.font = '500 22px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('الميزان لإدارة المبيعات والمخزون', pageWidthPx - paddingX, 138);

  // Invoice Number & Date (Left side)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F766E';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText(invoice.invoiceNumber, paddingX, 92);

  ctx.fillStyle = '#475569';
  ctx.font = '400 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(formatDateTime(invoice.createdAt), paddingX, 134);

  // Info Card Box
  const infoY = 186;
  const infoH = 96;
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.fillRect(paddingX, infoY, contentWidth, infoH);
  ctx.strokeRect(paddingX, infoY, contentWidth, infoH);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('اسم العميل', pageWidthPx - paddingX - 28, infoY + 32);

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 22px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(invoice.customerName || 'عميل نقدي', pageWidthPx - paddingX - 28, infoY + 66);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('عدد الأصناف / القطع', paddingX + 28, infoY + 32);

  const totalUnits = invoice.items.reduce((acc, it) => acc + it.quantity, 0);
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 22px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(`${invoice.items.length} صنف · ${totalUnits} قطعة`, paddingX + 28, infoY + 66);

  // Table Columns (RTL right-to-left positions)
  const tableTop = 320;
  const colIdxRight = pageWidthPx - paddingX - 20;
  const colCodeRight = pageWidthPx - paddingX - 75;
  const colNameRight = pageWidthPx - paddingX - 220;
  const colQtyCenter = paddingX + 410;
  const colPriceLeft = paddingX + 210;
  const colTotalLeft = paddingX + 20;

  // Table Header
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(paddingX, tableTop, contentWidth, tableHeaderHeight);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 20px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  const headerMidY = tableTop + tableHeaderHeight / 2;

  ctx.textAlign = 'right';
  ctx.fillText('#', colIdxRight, headerMidY);
  ctx.fillText('الكود', colCodeRight, headerMidY);
  ctx.fillText('اسم الصنف', colNameRight, headerMidY);

  ctx.textAlign = 'center';
  ctx.fillText('الكمية', colQtyCenter, headerMidY);

  ctx.textAlign = 'left';
  ctx.fillText('سعر الوحدة', colPriceLeft, headerMidY);
  ctx.fillText('الإجمالي', colTotalLeft, headerMidY);

  // Table Rows
  let currentY = tableTop + tableHeaderHeight;
  invoice.items.forEach((item, index) => {
    const rowMidY = currentY + rowHeight / 2;
    if (index % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(paddingX, currentY, contentWidth, rowHeight);
    }

    // Bottom hairline
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(paddingX, currentY + rowHeight);
    ctx.lineTo(pageWidthPx - paddingX, currentY + rowHeight);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(index + 1), colIdxRight, rowMidY);
    ctx.fillText(item.code, colCodeRight, rowMidY);

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 20px "IBM Plex Sans Arabic", sans-serif';
    const truncatedName = item.name.length > 36 ? `${item.name.slice(0, 35)}…` : item.name;
    ctx.fillText(truncatedName, colNameRight, rowMidY);

    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(item.quantity), colQtyCenter, rowMidY);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#334155';
    ctx.fillText(item.unitPrice.toFixed(2), colPriceLeft, rowMidY);

    ctx.fillStyle = '#0F172A';
    ctx.fillText(item.lineTotal.toFixed(2), colTotalLeft, rowMidY);

    currentY += rowHeight;
  });

  // Totals Summary Box (Left aligned in RTL)
  const summaryTop = currentY + 42;
  const summaryWidth = 460;
  const summaryX = paddingX;

  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.fillRect(summaryX, summaryTop, summaryWidth, 248);
  ctx.strokeRect(summaryX, summaryTop, summaryWidth, 248);

  // Subtotal
  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = '500 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('المجموع الفرعي:', summaryX + summaryWidth - 24, summaryTop + 34);
  ctx.textAlign = 'left';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(`${invoice.subtotal.toFixed(2)} ${currency}`, summaryX + 24, summaryTop + 34);

  // Discount
  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = '500 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('الخصم:', summaryX + summaryWidth - 24, summaryTop + 74);
  ctx.textAlign = 'left';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = invoice.discount > 0 ? '#DC2626' : '#64748B';
  ctx.fillText(`${invoice.discount.toFixed(2)} ${currency}`, summaryX + 24, summaryTop + 74);

  // Divider
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(summaryX + 20, summaryTop + 100);
  ctx.lineTo(summaryX + summaryWidth - 20, summaryTop + 100);
  ctx.stroke();

  // Grand Total
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F766E';
  ctx.font = '700 24px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('الإجمالي النهائي:', summaryX + summaryWidth - 24, summaryTop + 132);
  ctx.textAlign = 'left';
  ctx.font = '700 25px "IBM Plex Mono", monospace';
  ctx.fillText(`${invoice.total.toFixed(2)} ${currency}`, summaryX + 24, summaryTop + 132);

  // Paid & Remaining
  const pdfPaid = invoice.paidAmount ?? invoice.total;
  const pdfRemaining = invoice.remainingAmount ?? Number((invoice.total - pdfPaid).toFixed(2));
  const pdfRemainingLabel =
    pdfRemaining < 0
      ? 'الباقي للعميل:'
      : pdfRemaining > 0
      ? 'المتبقي على العميل:'
      : 'المتبقي:';

  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = '600 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('المدفوع:', summaryX + summaryWidth - 24, summaryTop + 174);
  ctx.textAlign = 'left';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#0F172A';
  ctx.fillText(`${pdfPaid.toFixed(2)} ${currency}`, summaryX + 24, summaryTop + 174);

  ctx.textAlign = 'right';
  ctx.fillStyle = pdfRemaining > 0 ? '#DC2626' : '#0F766E';
  ctx.font = '600 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(pdfRemainingLabel, summaryX + summaryWidth - 24, summaryTop + 214);
  ctx.textAlign = 'left';
  ctx.font = '700 21px "IBM Plex Mono", monospace';
  ctx.fillText(`${Math.abs(pdfRemaining).toFixed(2)} ${currency}`, summaryX + 24, summaryTop + 214);

  // Footer Note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 18px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText('شكراً لتعاملكم معنا — صدرت الفاتورة إلكترونياً من نظام الميزان', pageWidthPx / 2, canvasHeightPx - 56);

  // Convert Canvas to PDF using jsPDF
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = (canvasHeightPx * pdfWidth) / pageWidthPx;
  const pageHeightMm = pdf.internal.pageSize.getHeight();

  const imgData = canvas.toDataURL('image/png');
  if (pdfHeight <= pageHeightMm + 1) {
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
  } else {
    // Multi-page slice if very long invoice
    let remainingHeight = pdfHeight;
    let position = 0;
    while (remainingHeight > 0) {
      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      remainingHeight -= pageHeightMm;
      position -= pageHeightMm;
      if (remainingHeight > 0) {
        pdf.addPage();
      }
    }
  }

  pdf.save(`${invoice.invoiceNumber}.pdf`);
}
