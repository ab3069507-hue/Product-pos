import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, Ruler, Check, X, Sparkles } from 'lucide-react';
import { Product, UnitOfMeasure } from '../types/store';
import { formatDateTime, formatNumber } from '../utils/formatters';

interface UnitsPageProps {
  units: UnitOfMeasure[];
  products: Product[];
  onAddUnit: (name: string, symbol: string, allowDecimals: boolean) => UnitOfMeasure;
  onUpdateUnit: (
    id: string,
    name: string,
    symbol: string,
    allowDecimals: boolean
  ) => void;
  onDeleteUnit: (id: string) => void;
  onSeedCommonUnits: () => void;
}

export function UnitsPage({
  units,
  products,
  onAddUnit,
  onUpdateUnit,
  onDeleteUnit,
  onSeedCommonUnits,
}: UnitsPageProps) {
  const [editingUnit, setEditingUnit] = useState<UnitOfMeasure | null>(null);
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [allowDecimals, setAllowDecimals] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const productCountByUnit = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) {
      if (p.unitId) {
        map[p.unitId] = (map[p.unitId] || 0) + 1;
      }
    }
    return map;
  }, [products]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const resetForm = () => {
    setEditingUnit(null);
    setName('');
    setSymbol('');
    setAllowDecimals(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingUnit) {
      onUpdateUnit(editingUnit.id, name, symbol, allowDecimals);
      showToast(`تم تحديث وحدة القياس "${name.trim()}".`);
    } else {
      onAddUnit(name, symbol, allowDecimals);
      showToast(`تمت إضافة وحدة القياس "${name.trim()}".`);
    }
    resetForm();
  };

  const startEdit = (unit: UnitOfMeasure) => {
    setEditingUnit(unit);
    setName(unit.name);
    setSymbol(unit.symbol);
    setAllowDecimals(unit.allowDecimals);
  };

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
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">إجمالي وحدات القياس</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatNumber(units.length)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">وحدات تقبل الكسور (وزن/طول)</div>
          <div className="mt-1.5 text-2xl font-bold text-teal-700 font-mono-num">
            {formatNumber(units.filter((u) => u.allowDecimals).length)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">منتجات مربوطة بوحدات قياس</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono-num">
            {formatNumber(products.filter((p) => !!p.unitId).length)}
          </div>
        </div>
      </div>

      {/* Add / Edit Unit Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            {editingUnit ? `تعديل وحدة القياس: ${editingUnit.name}` : 'إضافة وحدة قياس جديدة'}
          </h2>
          {units.length === 0 && (
            <button
              type="button"
              onClick={() => {
                onSeedCommonUnits();
                showToast('تمت إضافة وحدات القياس الشائعة بنجاح.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg self-start"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>إضافة الوحدات الشائعة تلقائياً</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              اسم الوحدة *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: قطعة، كيلوجرام، كرتونة، لتر"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              الاختصار / الرمز
            </label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="مثال: ق، كجم، كرتونة"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center h-10">
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowDecimals}
                onChange={(e) => setAllowDecimals(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>تقبل كميات عشرية (مثل 1.5 كجم)</span>
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          {editingUnit && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              إلغاء التعديل
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{editingUnit ? 'حفظ التعديل' : 'إضافة وحدة القياس'}</span>
          </button>
        </div>
      </form>

      {/* Units Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">قائمة وحدات القياس</h3>
          {units.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSeedCommonUnits();
                showToast('تمت إضافة أي وحدات قياس شائعة ناقصة.');
              }}
              className="text-xs font-semibold text-teal-700 hover:text-teal-900"
            >
              + استكمال الوحدات الشائعة
            </button>
          )}
        </div>

        {units.length === 0 ? (
          <div className="p-12 text-center">
            <Ruler className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-900">
              لا توجد وحدات قياس مسجلة
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              أضف وحدات القياس (مثل قطعة، كرتونة، كيلوجرام) لربطها بالمنتجات ونقطة البيع.
            </p>
            <button
              type="button"
              onClick={() => {
                onSeedCommonUnits();
                showToast('تمت إضافة الوحدات الشائعة.');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <Sparkles className="w-4 h-4" />
              <span>إضافة الوحدات الشائعة الآن</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">اسم الوحدة</th>
                  <th className="py-3 px-4">الاختصار</th>
                  <th className="py-3 px-4">نوع الكمية</th>
                  <th className="py-3 px-4 text-center">المنتجات المرتبطة</th>
                  <th className="py-3 px-4">تاريخ الإضافة</th>
                  <th className="py-3 px-4 text-left">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {units.map((unit) => (
                  <tr key={unit.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {unit.name}
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-mono-num">
                      {unit.symbol}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {unit.allowDecimals ? (
                        <span className="text-teal-700 font-medium">
                          تقبل الكسور العشرية
                        </span>
                      ) : (
                        <span className="text-slate-600">أعداد صحيحة فقط</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-mono-num text-slate-700">
                      {formatNumber(productCountByUnit[unit.id] || 0)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(unit.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-left">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(unit)}
                          title="تعديل"
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteUnit(unit.id)}
                          title="حذف"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
