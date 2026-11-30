import { useState } from 'react';
import { Download, Monitor, X, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Suppress when already running as a standalone desktop/mobile app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
        title="تثبيت البرنامج كتطبيق سطح مكتب يعمل بدون إنترنت"
      >
        <Download className="w-3.5 h-3.5 text-teal-700" />
        <span className="hidden sm:inline">تثبيت سطح مكتب (أوفلاين)</span>
        <span className="sm:hidden">تثبيت</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Monitor className="w-4.5 h-4.5 text-teal-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    تثبيت الميزان على سطح المكتب (أوفلاين)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    تطبيق ويب تقدمي (PWA) يعمل بدون إنترنت
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-sm text-slate-700 space-y-2 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <p className="font-semibold text-slate-900">
                  التثبيت على iPhone / iPad (Safari):
                </p>
                <ol className="list-decimal list-inside space-y-1 text-xs leading-relaxed text-slate-600">
                  <li>
                    اضغط على زر <strong>المشاركة (Share)</strong> في شريط Safari.
                  </li>
                  <li>
                    اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="text-sm text-slate-700 space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <p className="font-semibold text-slate-900">
                  التثبيت على الكمبيوتر (Windows / Mac — Chrome أو Edge):
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed text-slate-600">
                  <li>
                    افتح رابط التطبيق في نافذة متصفح مستقلة (خارج إطار المعاينة إن
                    وُجد).
                  </li>
                  <li>
                    اضغط على أيقونة <strong>التثبيت (Install)</strong> في يمين شريط
                    العنوان، أو من قائمة المتصفح <strong>⋮ ← التطبيقات ← تثبيت الميزان</strong>.
                  </li>
                  <li>
                    سيُضاف اختصار على سطح المكتب ويعمل التطبيق{' '}
                    <strong>بدون إنترنت (أوفلاين)</strong> مع حفظ جميع البيانات محلياً على جهازك.
                  </li>
                </ol>
              </div>
            )}

            <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                ملاحظة: يتم التثبيت كتطبيق سطح مكتب (PWA) عبر المتصفح ويعمل أوفلاين
                بالكامل، ولا ينشئ ملف تنصيب <span className="font-mono-num">.exe</span>{' '}
                مستقل.
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
