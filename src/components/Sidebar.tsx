import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Warehouse,
  Ruler,
  Receipt,
  RotateCcw,
  Wallet,
  X,
} from 'lucide-react';
import { ActivePage } from '../types/store';
import { formatCurrency } from '../utils/formatters';

interface SidebarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  treasuryBalance: number;
  currency: string;
  lowStockCount: number;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  label: string;
  items: Array<{
    id: ActivePage;
    label: string;
    icon: typeof LayoutDashboard;
    badgeCount?: number;
  }>;
}

export function Sidebar({
  activePage,
  onNavigate,
  treasuryBalance,
  currency,
  lowStockCount,
  isOpenMobile,
  onCloseMobile,
}: SidebarProps) {
  const navGroups: NavGroup[] = [
    {
      label: 'القيادة',
      items: [{ id: 'home', label: 'الصفحة الرئيسية', icon: LayoutDashboard }],
    },
    {
      label: 'المبيعات والعمليات',
      items: [
        { id: 'pos', label: 'نقطة البيع', icon: ShoppingCart },
        { id: 'invoices', label: 'الفواتير', icon: Receipt },
        { id: 'returns', label: 'المرتجعات', icon: RotateCcw },
      ],
    },
    {
      label: 'المخزون والكتالوج',
      items: [
        {
          id: 'products',
          label: 'المنتجات والأقسام',
          icon: Package,
          badgeCount: lowStockCount > 0 ? lowStockCount : undefined,
        },
        { id: 'warehouses', label: 'المخازن والتحويلات', icon: Warehouse },
        { id: 'units', label: 'وحدات القياس', icon: Ruler },
      ],
    },
    {
      label: 'المالية',
      items: [{ id: 'treasury', label: 'الخزنة', icon: Wallet }],
    },
  ];

  const handleSelect = (page: ActivePage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-l border-slate-200 w-64 select-none">
      {/* Brand Header */}
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-2.5 text-right focus:outline-none group"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 group-hover:bg-teal-700 transition-colors">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-4.5 h-4.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v18" />
              <path d="M5 7h14" />
              <path d="M3 14l2-7 2 7a2 2 0 0 1-4 0Z" />
              <path d="M17 14l2-7 2 7a2 2 0 0 1-4 0Z" />
            </svg>
          </div>
          <span className="text-lg font-bold font-display text-slate-900 tracking-tight whitespace-nowrap">
            الميزان
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
          aria-label="إغلاق القائمة"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav
        aria-label="القائمة الرئيسية"
        className="flex-1 overflow-y-auto px-3 py-5 space-y-6"
      >
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold text-slate-400">
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-teal-400' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate whitespace-nowrap">
                      {item.label}
                    </span>
                  </span>
                  {item.badgeCount !== undefined && (
                    <span
                      className={`text-[11px] font-mono-num font-bold ${
                        isActive ? 'text-amber-300' : 'text-amber-600'
                      }`}
                      title="منتجات منخفضة المخزون"
                    >
                      {item.badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sidebar Treasury Footer */}
      <div className="p-3 border-t border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('treasury')}
          className="w-full text-right bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg p-3.5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>السيولة بالخزنة</span>
            <Wallet className="w-3.5 h-3.5 text-teal-700" />
          </div>
          <div
            className={`mt-1 text-base font-bold font-mono-num ${
              treasuryBalance < 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {formatCurrency(treasuryBalance, currency)}
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
