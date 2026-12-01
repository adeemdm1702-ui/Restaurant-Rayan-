import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { SANDWICH_PRICE_NOTICE } from '../constants/restaurant';
import { useCart } from '../context/CartContext';
import { formatDzd } from '../utils/algiersTime';

export function CartDrawer() {
  const {
    items,
    isDrawerOpen,
    subtotal,
    hasPendingPriceItems,
    closeDrawer,
    incrementItem,
    decrementItem,
    removeItem,
  } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) return null;

  const handleCheckout = () => {
    closeDrawer();
    navigate('/checkout');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="سلة المشتريات"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#231417]/50 backdrop-blur-[2px]"
        onClick={closeDrawer}
      />

      {/* Drawer Panel (left side in RTL visually via justify-end) */}
      <aside className="relative z-10 w-full max-w-md bg-[#FBF8F4] h-full flex flex-col border-r border-[#E5D9CC] shadow-2xl">
        <div className="px-6 py-5 border-b border-[#E5D9CC] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#5C111D]" />
            <h2 className="font-display text-2xl font-bold text-[#231417]">
              سلة المشتريات
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="إغلاق السلة"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#685658] hover:bg-[#F3ECE4] hover:text-[#231417] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-full bg-[#F3ECE4] flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-[#8E652A]" />
              </div>
              <p className="font-display text-xl font-bold text-[#231417] mb-1.5">
                السلة فارغة حالياً
              </p>
              <p className="text-sm text-[#685658] mb-6 max-w-xs">
                تصفح قائمة اليوم واختر الأطباق أو السندويتشات التي ترغب في طلبها.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  navigate('/menu');
                }}
                className="px-5 py-2.5 text-sm font-medium bg-[#5C111D] text-white rounded-lg hover:bg-[#420A13] transition-colors cursor-pointer"
              >
                عرض قائمة الطعام
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5D9CC]">
              {items.map((item) => {
                const isPending = item.isSandwich || item.price === null;
                return (
                  <li key={item.dishId} className="py-4 first:pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[#231417] truncate">
                          {item.name}
                        </h3>
                        {isPending ? (
                          <p className="text-xs text-[#8E652A] mt-0.5 font-medium">
                            {item.sandwichType ? `نوع السندويتش: ${item.sandwichType} · ` : ''}
                            السعر يحدد بعد التأكيد
                          </p>
                        ) : (
                          <p className="text-xs text-[#685658] mt-0.5 tabular-nums">
                            {formatDzd(item.price as number)} للطبق
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.dishId)}
                        aria-label={`حذف ${item.name}`}
                        className="p-1.5 text-[#685658] hover:text-[#9B1C1C] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E5D9CC] rounded-lg bg-white">
                        <button
                          type="button"
                          onClick={() => incrementItem(item.dishId)}
                          aria-label="زيادة الكمية"
                          className="w-9 h-9 flex items-center justify-center text-[#231417] hover:bg-[#F3ECE4] transition-colors cursor-pointer rounded-r-lg"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center text-sm font-semibold tabular-nums text-[#231417]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => decrementItem(item.dishId)}
                          aria-label="تقليل الكمية"
                          className="w-9 h-9 flex items-center justify-center text-[#231417] hover:bg-[#F3ECE4] transition-colors cursor-pointer rounded-l-lg"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {isPending ? (
                        <span className="text-xs font-semibold text-[#8E652A]">
                          يُحدد بعد التأكيد
                        </span>
                      ) : (
                        <span className="text-sm font-bold text-[#5C111D] tabular-nums">
                          {formatDzd((item.price as number) * item.quantity)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Drawer Footer */}
        {items.length > 0 && (
          <div className="p-6 border-t border-[#E5D9CC] bg-white space-y-4">
            {hasPendingPriceItems ? (
              <div className="space-y-2.5">
                {subtotal > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#685658] font-medium">
                      مجموع الأطباق ذات السعر الثابت
                    </span>
                    <span className="font-bold text-[#231417] tabular-nums">
                      {formatDzd(subtotal)}
                    </span>
                  </div>
                )}
                <p className="text-xs leading-relaxed text-[#7A541F] bg-[#FAF3E6] border border-[#E6CFA6] rounded-lg p-3">
                  {SANDWICH_PRICE_NOTICE}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-between text-base">
                <span className="text-[#685658] font-medium">مجموع الأطباق</span>
                <span className="font-bold text-lg text-[#231417] tabular-nums">
                  {formatDzd(subtotal)}
                </span>
              </div>
            )}
            <p className="text-xs text-[#685658]">
              يتم تحديد البلدية واحتساب رسوم التوصيل في صفحة إتمام الطلب.
            </p>
            <button
              type="button"
              onClick={handleCheckout}
              className="w-full py-3.5 px-5 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>الانتقال إلى إتمام الطلب</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
