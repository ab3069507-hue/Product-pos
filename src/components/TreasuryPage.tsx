import React, { useState, useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { TreasuryTransaction } from '../types/store';
import { formatCurrency, formatDateTime } from '../utils/formatters';

interface TreasuryPageProps {
  transactions: TreasuryTransaction[];
  summary: {
    totalIn: number;
    totalOut: number;
    balance: number;
  };
  currency: string;
  onAddEntry: (
    direction: 'in' | 'out',
    amount: number,
    description: string,
    reference?: string
  ) => void;
  onDeleteEntry: (id: string) => void;
  onResetAllData: () => void;
}

type LedgerFilter = 'all' | 'in' | 'out';

export function TreasuryPage({
  transactions,
  summary,
  currency,
  onAddEntry,
  onDeleteEntry,
  onResetAllData,
}: TreasuryPageProps) {
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [search, setSearch] = useState('');
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Income (مستلم) Form State
  const [incomeAmount, setIncomeAmount] = useState('');
  const [incomeDesc, setIncomeDesc] = useState('');

  // Expense (مصروفات) Form State
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');

  const handleAddIncome = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(incomeAmount);
    if (Number.isNaN(amount) || amount <= 0 || !incomeDesc.trim()) return;
    onAddEntry('in', amount, incomeDesc.trim());
    setIncomeAmount('');
    setIncomeDesc('');
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(expenseAmount);
    if (Number.isNaN(amount) || amount <= 0 || !expenseDesc.trim()) return;
    onAddEntry('out', amount, expenseDesc.trim());
    setExpenseAmount('');
    setExpenseDesc('');
  };

  // Compute running balance chronologically (oldest to newest), then map by id
  const runningBalanceById = useMemo(() => {
    const chronological = [...transactions].reverse();
    let running = 0;
    const map: Record<string, number> = {};
    for (const tx of chronological) {
      running += tx.direction === 'in' ? tx.amount : -tx.amount;
      map[tx.id] = running;
    }
    return map;
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter !== 'all' && tx.direction !== filter) return false;
      if (!q) return true;
      return (
        tx.description.toLowerCase().includes(q) ||
        (tx.reference && tx.reference.toLowerCase().includes(q))
      );
    });
  }, [transactions, filter, search]);

  const getTypeLabel = (tx: TreasuryTransaction) => {
    switch (tx.type) {
      case 'sale_income':
        return 'مستلم مبيعات';
      case 'manual_income':
        return 'مستلم يدوي';
      case 'product_purchase':
        return 'مشتريات منتجات';
      case 'sale_return':
        return 'مرتجع مبيعات';
      case 'manual_expense':
        return 'مصروفات';
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            الرصيد الحالي في الخزنة
          </div>
          <div
            className={`mt-2 text-3xl font-bold font-mono-num ${
              summary.balance < 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {formatCurrency(summary.balance, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            صافي المستلم مطروحاً منه المصروفات والمشتريات
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            إجمالي المستلم (الوارد للخزنة)
          </div>
          <div className="mt-2 text-3xl font-bold font-mono-num text-emerald-700">
            + {formatCurrency(summary.totalIn, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            يشمل المبيعات اليومية والإيداعات المستلمة
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            إجمالي المصروفات والمشتريات
          </div>
          <div className="mt-2 text-3xl font-bold font-mono-num text-red-600">
            - {formatCurrency(summary.totalOut, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            يشمل مشتريات المنتجات والمصروفات المسجلة
          </div>
        </div>
      </div>

      {/* Record Income (المستلم) & Record Expense (المصروفات) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleAddIncome}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <ArrowDownLeft className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">
              تسجيل مستلم (وارد للخزنة)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                المبلغ ({currency}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={incomeAmount}
                onChange={(e) => setIncomeAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                بيان المستلم / المصدر *
              </label>
              <input
                type="text"
                required
                value={incomeDesc}
                onChange={(e) => setIncomeDesc(e.target.value)}
                placeholder="مثال: إيداع نقدي أو تحصيل من عميل"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
            >
              إضافة مستلم للخزنة
            </button>
          </div>
        </form>

        <form
          onSubmit={handleAddExpense}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <ArrowUpRight className="w-4 h-4 text-red-600" />
            <h2 className="text-base font-bold text-slate-900">
              تسجيل مصروفات (خصم من الخزنة)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                المبلغ ({currency}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                بيان المصروف *
              </label>
              <input
                type="text"
                required
                value={expenseDesc}
                onChange={(e) => setExpenseDesc(e.target.value)}
                placeholder="مثال: إيجار، كهرباء، رواتب، نقل..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
            >
              تسجيل مصروف وخصمه
            </button>
          </div>
        </form>
      </div>

      {/* Treasury Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(
              [
                { id: 'all', label: 'كل الحركات' },
                { id: 'in', label: 'المستلم (الوارد)' },
                { id: 'out', label: 'المصروفات والمشتريات' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث في البيان أو المرجع..."
                className="w-full pr-9 pl-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsResetModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير البرنامج</span>
            </button>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center">
            <Wallet className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-600">
              لا توجد حركات مسجلة في الخزنة مطابقة للفلتر الحالي.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">التاريخ والوقت</th>
                  <th className="py-3 px-4">النوع</th>
                  <th className="py-3 px-4">البيان</th>
                  <th className="py-3 px-4">المرجع</th>
                  <th className="py-3 px-4 text-left">المبلغ</th>
                  <th className="py-3 px-4 text-left">الرصيد بعد الحركة</th>
                  <th className="py-3 px-4 text-left w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => {
                  const isIn = tx.direction === 'in';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            isIn ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {getTypeLabel(tx)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {tx.description}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono-num text-slate-500 whitespace-nowrap">
                        {tx.reference || '—'}
                      </td>
                      <td
                        className={`py-3 px-4 text-left font-mono-num font-bold whitespace-nowrap ${
                          isIn ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {isIn ? '+' : '-'} {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="py-3 px-4 text-left font-mono-num text-slate-700 whitespace-nowrap">
                        {formatCurrency(runningBalanceById[tx.id] ?? 0, currency)}
                      </td>
                      <td className="py-3 px-4 text-left">
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(tx.id)}
                          title="حذف الحركة"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Reset All Data Confirmation Modal */}
      {isResetModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-900">
                تأكيد تصفير البرنامج
              </h2>
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                سيتم حذف جميع المنتجات المسجلة، وسجل الفواتير، وحركات الخزنة وإعادة جميع الأرصدة إلى الصفر. لا يمكن التراجع عن هذه الخطوة.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setIsResetModalOpen(false);
                  }}
                  className="px-5 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                >
                  تأكيد التصفير بالكامل
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
