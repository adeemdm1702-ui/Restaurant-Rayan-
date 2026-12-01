import {
  CheckCircle2,
  Clock,
  PackageCheck,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ORDER_STATUS_META,
  ORDER_STATUS_STEPS,
  SANDWICH_PRICE_NOTICE,
} from '../constants/restaurant';
import { lookupOrderTracking } from '../services/restaurantApi';
import type { OrderStatus, OrderTrackingDoc } from '../types';
import { formatDzd, formatTimestampArabic } from '../utils/algiersTime';

const STEP_ICONS: Record<OrderStatus, typeof Clock> = {
  pending: Clock,
  confirmed: PackageCheck,
  shipped: Truck,
  delivered: CheckCircle2,
  cancelled: XCircle,
};

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const initialOrder = searchParams.get('order') ?? '';
  const initialPhone = searchParams.get('phone') ?? '';

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [phone, setPhone] = useState(initialPhone);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tracking, setTracking] = useState<OrderTrackingDoc | null>(null);

  const runSearch = async (ord: string, ph: string) => {
    const cleanOrd = ord.trim().toUpperCase();
    const cleanPh = ph.trim();
    if (!cleanOrd || !cleanPh) {
      setErrorMsg('يرجى إدخال رقم الطلب ورقم الهاتف للتحقق.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSearched(true);
    try {
      const result = await lookupOrderTracking(cleanOrd, cleanPh);
      setTracking(result);
    } catch {
      setErrorMsg('حدث خطأ أثناء البحث عن الطلب. يرجى المحاولة مجدداً.');
      setTracking(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrder && initialPhone) {
      void runSearch(initialOrder, initialPhone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(orderNumber, phone);
  };

  const currentStepIdx = tracking
    ? ORDER_STATUS_STEPS.indexOf(tracking.status)
    : -1;

  return (
    <div className="bg-[#FBF8F4] min-h-[75vh] py-12 sm:py-16 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <p className="text-xs font-medium text-[#8E652A]">متابعة فورية وآمنة</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#231417]">
            تتبع حالة الطلب
          </h1>
          <p className="text-sm text-[#685658] max-w-md mx-auto">
            أدخل رقم الطلب ورقم الهاتف الذي استخدمته عند الطلب للاطلاع على حالة
            طلبك الحالية بخصوصية تامة.
          </p>
        </div>

        {/* Lookup Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E5D9CC] rounded-xl p-6 sm:p-8 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="trackOrderNumber"
                className="block text-sm font-medium text-[#231417]"
              >
                رقم الطلب
              </label>
              <input
                id="trackOrderNumber"
                type="text"
                required
                dir="ltr"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="RYN-261201-1234"
                className="w-full px-3.5 py-2.5 text-sm text-right bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] tabular-nums focus:outline-none focus:border-[#5C111D]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="trackPhone"
                className="block text-sm font-medium text-[#231417]"
              >
                رقم الهاتف
              </label>
              <input
                id="trackPhone"
                type="tel"
                required
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="06XX XX XX XX"
                className="w-full px-3.5 py-2.5 text-sm text-right bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] tabular-nums focus:outline-none focus:border-[#5C111D]"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-[#9B1C1C] font-medium">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-6 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'جاري البحث...' : 'التحقق من حالة الطلب'}</span>
          </button>
        </form>

        {/* Results */}
        {!loading && searched && !tracking && !errorMsg && (
          <div className="bg-white border border-[#E5D9CC] rounded-xl p-8 text-center space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#231417]">
              لم يتم العثور على طلب مطابق
            </h2>
            <p className="text-sm text-[#685658]">
              تأكد من كتابة رقم الطلب ورقم الهاتف بشكل صحيح كما وردا عند تأكيد
              الطلب.
            </p>
          </div>
        )}

        {tracking && (
          <div className="bg-white border border-[#E5D9CC] rounded-xl p-6 sm:p-8 space-y-6">
            {/* Top Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F0E6DB]">
              <div>
                <p className="text-xs text-[#685658]">رقم الطلب</p>
                <p
                  className="text-xl font-bold text-[#231417] tabular-nums"
                  dir="ltr"
                >
                  {tracking.orderNumber}
                </p>
              </div>
              <div
                className={`px-3.5 py-1.5 rounded-lg border text-sm font-semibold w-fit ${
                  ORDER_STATUS_META[tracking.status].bgClass
                } ${ORDER_STATUS_META[tracking.status].textClass} ${
                  ORDER_STATUS_META[tracking.status].borderClass
                }`}
              >
                {ORDER_STATUS_META[tracking.status].label}
              </div>
            </div>

            <p className="text-sm text-[#4A3639] leading-relaxed">
              {ORDER_STATUS_META[tracking.status].description}
            </p>

            {/* Visual Status Timeline */}
            {tracking.status === 'cancelled' ? (
              <div className="p-4 rounded-lg bg-[#FDF2F2] border border-[#F3C6C6] flex items-center gap-3 text-[#9B1C1C] text-sm font-medium">
                <XCircle className="w-5 h-5 shrink-0" />
                <span>تم إلغاء هذا الطلب.</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {ORDER_STATUS_STEPS.map((step, index) => {
                  const Icon = STEP_ICONS[step];
                  const completed = currentStepIdx >= index;
                  const active = currentStepIdx === index;
                  return (
                    <div
                      key={step}
                      className={`p-3.5 rounded-lg border text-center space-y-2 ${
                        active
                          ? 'bg-[#5C111D] text-white border-[#5C111D]'
                          : completed
                          ? 'bg-[#F9EDEF] text-[#5C111D] border-[#E4C2C7]'
                          : 'bg-[#FBF8F4] text-[#8F7D7F] border-[#E5D9CC]'
                      }`}
                    >
                      <Icon className="w-5 h-5 mx-auto" />
                      <p className="text-xs font-semibold">
                        {ORDER_STATUS_META[step].label}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Zero-PII Order Breakdown */}
            <div className="pt-4 border-t border-[#E5D9CC] space-y-3 text-sm">
              <div className="flex justify-between text-xs text-[#685658]">
                <span>بلدية التوصيل: {tracking.municipality}</span>
                <span>تاريخ الطلب: {formatTimestampArabic(tracking.createdAt)}</span>
              </div>

              {tracking.pricingStatus === 'pending_price' && (
                <div className="p-3.5 rounded-lg bg-[#FAF3E6] border border-[#E6CFA6] text-xs leading-relaxed text-[#7A541F] font-medium">
                  {SANDWICH_PRICE_NOTICE}
                </div>
              )}

              <ul className="divide-y divide-[#F0E6DB] border-t border-b border-[#F0E6DB] py-2">
                {tracking.itemsSummary.map((item, idx) => (
                  <li
                    key={`${item.name}-${idx}`}
                    className="py-2 flex items-center justify-between gap-3"
                  >
                    <span className="text-[#231417]">
                      {item.name}{' '}
                      <span className="text-xs text-[#685658] tabular-nums">
                        × {item.quantity}
                      </span>
                    </span>
                    {item.pricePending || item.lineTotal === null ? (
                      <span className="text-xs font-semibold text-[#8E652A]">
                        بانتظار تحديد السعر
                      </span>
                    ) : (
                      <span className="font-medium text-[#231417] tabular-nums">
                        {formatDzd(item.lineTotal)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>

              <div className="space-y-1.5">
                {tracking.subtotal !== null && (
                  <div className="flex justify-between">
                    <span className="text-[#685658]">
                      {tracking.pricingStatus === 'pending_price'
                        ? 'مجموع الأطباق ذات السعر الثابت'
                        : 'مجموع الأطباق'}
                    </span>
                    <span className="tabular-nums font-medium">
                      {formatDzd(tracking.subtotal)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#685658]">سعر التوصيل</span>
                  <span className="tabular-nums font-medium">
                    {formatDzd(tracking.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#F0E6DB] text-base font-bold">
                  <span>المجموع النهائي</span>
                  {tracking.total !== null ? (
                    <span className="text-[#5C111D] tabular-nums">
                      {formatDzd(tracking.total)}
                    </span>
                  ) : (
                    <span className="text-sm text-[#8E652A]">
                      يُحدد بعد تأكيد سعر السندويتشات
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
