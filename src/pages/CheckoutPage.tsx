import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  Copy,
  MapPin,
  SearchCheck,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ANNABA_MUNICIPALITIES,
  DELIVERY_FEE_DZD,
  SANDWICH_PRICE_NOTICE,
} from '../constants/restaurant';
import { useCart } from '../context/CartContext';
import { useTodayMenu } from '../hooks/useTodayMenu';
import {
  createSecureOrder,
  type CreatedOrderResult,
} from '../services/restaurantApi';
import type { Municipality } from '../types';
import { formatDzd } from '../utils/algiersTime';
import { isValidPhoneInput } from '../utils/trackingCrypto';

export function CheckoutPage() {
  const { items, subtotal, hasPendingPriceItems, clearCart, openDrawer } = useCart();
  const { isPublished } = useTodayMenu();
  const hasRegularDishes = items.some((it) => !it.isSandwich);

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [municipality, setMunicipality] = useState<Municipality | ''>('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [reviewMode, setReviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [orderResult, setOrderResult] = useState<{
    result: CreatedOrderResult;
    phoneUsed: string;
    municipalityUsed: Municipality;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const deliveryFee = municipality ? DELIVERY_FEE_DZD : 0;
  const grandTotal = subtotal + deliveryFee;

  const validateForm = (): string | null => {
    if (items.length === 0) return 'سلة المشتريات فارغة.';
    if (customerName.trim().length < 2) return 'يرجى إدخال الاسم الكامل.';
    if (!isValidPhoneInput(phone)) {
      return 'يرجى إدخال رقم هاتف جزائري صحيح (مثال: 0699394217).';
    }
    if (!municipality) return 'يرجى اختيار بلدية التوصيل.';
    if (address.trim().length < 4) return 'يرجى كتابة العنوان بالتفصيل.';
    return null;
  };

  const handleProceedToReview = (e: FormEvent) => {
    e.preventDefault();
    const err = validateForm();
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setReviewMode(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmOrder = async () => {
    const err = validateForm();
    if (err || !municipality) {
      setErrorMsg(err ?? 'يرجى التحقق من البيانات.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await createSecureOrder({
        customerName,
        phone,
        municipality,
        address,
        notes,
        cartItems: items,
      });
      setOrderResult({
        result,
        phoneUsed: phone.trim(),
        municipalityUsed: municipality,
      });
      clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      const msg =
        error instanceof Error && !error.message.startsWith('{')
          ? error.message
          : 'تعذر إرسال الطلب حالياً. يرجى التأكد من توفر الأطباق في قائمة اليوم والمحاولة مجدداً.';
      setErrorMsg(msg);
      setReviewMode(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyOrderNumber = async () => {
    if (!orderResult) return;
    try {
      await navigator.clipboard.writeText(orderResult.result.orderNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  // Success State after Order Submission
  if (orderResult) {
    const { result, phoneUsed, municipalityUsed } = orderResult;
    const trackUrl = `/track?order=${encodeURIComponent(
      result.orderNumber
    )}&phone=${encodeURIComponent(phoneUsed)}`;

    return (
      <div className="bg-[#FBF8F4] min-h-[75vh] py-12 px-4 sm:px-6">
        <div className="max-w-xl mx-auto bg-white border border-[#E5D9CC] rounded-xl p-8 sm:p-10 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-[#EDF7F1] border border-[#C0E2CE] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-[#1F6340]" />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#231417]">
              تم استلام طلبك بنجاح
            </h1>
            <p className="text-sm text-[#685658] leading-relaxed">
              شكراً لطلبك من مطعم ريان. احتفظ برقم الطلب التالي لمتابعة حالة طلبك
              في أي وقت.
            </p>
          </div>

          <div className="bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg p-5 space-y-2">
            <p className="text-xs text-[#685658]">رقم الطلب الفريد</p>
            <div className="flex items-center justify-center gap-3">
              <span
                className="text-2xl font-bold tracking-wider text-[#5C111D] tabular-nums"
                dir="ltr"
              >
                {result.orderNumber}
              </span>
              <button
                type="button"
                onClick={handleCopyOrderNumber}
                aria-label="نسخ رقم الطلب"
                className="p-2 rounded-lg border border-[#E5D9CC] bg-white text-[#5C111D] hover:bg-[#F3ECE4] transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            {copied && (
              <p className="text-xs text-[#1F6340] font-medium">
                تم نسخ رقم الطلب بنجاح
              </p>
            )}
          </div>

          {result.pricingStatus === 'pending_price' && (
            <div className="p-4 rounded-lg bg-[#FAF3E6] border border-[#E6CFA6] text-xs leading-relaxed text-[#7A541F] font-medium text-right">
              {SANDWICH_PRICE_NOTICE}
            </div>
          )}

          <div className="text-sm border-t border-b border-[#E5D9CC] py-4 space-y-2 text-right">
            <div className="flex justify-between">
              <span className="text-[#685658]">بلدية التوصيل</span>
              <span className="font-medium text-[#231417]">{municipalityUsed}</span>
            </div>
            {result.subtotal !== null && (
              <div className="flex justify-between">
                <span className="text-[#685658]">
                  {result.pricingStatus === 'pending_price'
                    ? 'مجموع الأطباق ذات السعر الثابت'
                    : 'مجموع الأطباق'}
                </span>
                <span className="tabular-nums font-medium text-[#231417]">
                  {formatDzd(result.subtotal)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#685658]">سعر التوصيل</span>
              <span className="tabular-nums font-medium text-[#231417]">
                {formatDzd(result.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#F0E6DB] text-base font-bold">
              <span className="text-[#231417]">المجموع النهائي</span>
              {result.total !== null ? (
                <span className="tabular-nums text-[#5C111D]">
                  {formatDzd(result.total)}
                </span>
              ) : (
                <span className="text-sm text-[#8E652A]">
                  يُحدد بعد تأكيد سعر السندويتشات
                </span>
              )}
            </div>
            <div className="flex justify-between text-xs text-[#685658] pt-1">
              <span>طريقة الدفع</span>
              <span>الدفع نقداً عند الاستلام</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              to={trackUrl}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] transition-colors"
            >
              <SearchCheck className="w-4 h-4" />
              <span>تتبع حالة الطلب الآن</span>
            </Link>
            <Link
              to="/menu"
              className="w-full sm:w-auto px-6 py-3 border border-[#E5D9CC] text-sm font-medium text-[#231417] rounded-lg hover:bg-[#F3ECE4] transition-colors"
            >
              العودة إلى قائمة الطعام
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Empty Cart Guard
  if (items.length === 0) {
    return (
      <div className="bg-[#FBF8F4] min-h-[70vh] py-16 px-4 sm:px-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-[#E5D9CC] rounded-xl p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-[#F3ECE4] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-6 h-6 text-[#8E652A]" />
          </div>
          <h1 className="font-display text-3xl font-bold text-[#231417]">
            سلة المشتريات فارغة
          </h1>
          <p className="text-sm text-[#685658]">
            أضف أطباقك المفضلة من قائمة اليوم أولاً ثم عد لإتمام طلبك.
          </p>
          <div className="pt-2">
            <Link
              to="/menu"
              className="inline-flex items-center justify-center px-6 py-3 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] transition-colors"
            >
              تصفح قائمة الطعام
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FBF8F4] min-h-[75vh] py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="mb-8 space-y-2">
          <Link
            to="/menu"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#685658] hover:text-[#5C111D] transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة إلى قائمة الطعام</span>
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#231417]">
            {reviewMode ? 'مراجعة الطلب قبل التأكيد' : 'إتمام الطلب'}
          </h1>
        </div>

        {!isPublished && hasRegularDishes && (
          <div className="mb-6 p-4 bg-[#FAF3E6] border border-[#E6CFA6] rounded-lg text-sm text-[#8E652A]">
            ملاحظة: قائمة اليوم غير منشورة حالياً، لن يتم قبول الطلب للأطباق اليومية
            حتى تفعيل القائمة من الإدارة.
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 bg-[#FDF2F2] border border-[#F3C6C6] rounded-lg text-sm text-[#9B1C1C]">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Column: Form OR Pre-Confirmation Review */}
          <div className="lg:col-span-7 bg-white border border-[#E5D9CC] rounded-xl p-6 sm:p-8">
            {!reviewMode ? (
              <form onSubmit={handleProceedToReview} className="space-y-5">
                <h2 className="font-display text-2xl font-bold text-[#231417] pb-3 border-b border-[#F0E6DB]">
                  بيانات الزبون والتوصيل
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="customerName"
                      className="block text-sm font-medium text-[#231417]"
                    >
                      الاسم الكامل <span className="text-[#9B1C1C]">*</span>
                    </label>
                    <input
                      id="customerName"
                      type="text"
                      required
                      maxLength={120}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="مثال: أمين بن علي"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] focus:outline-none focus:border-[#5C111D]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="phone"
                      className="block text-sm font-medium text-[#231417]"
                    >
                      رقم الهاتف <span className="text-[#9B1C1C]">*</span>
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      required
                      dir="ltr"
                      maxLength={20}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="06XX XX XX XX"
                      className="w-full px-3.5 py-2.5 text-sm text-right bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] tabular-nums focus:outline-none focus:border-[#5C111D]"
                    />
                  </div>
                </div>

                {/* Annaba Municipalities Selector — Exclusively on Checkout */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="municipality"
                    className="block text-sm font-medium text-[#231417]"
                  >
                    بلدية التوصيل (ولاية عنابة){' '}
                    <span className="text-[#9B1C1C]">*</span>
                  </label>
                  <select
                    id="municipality"
                    required
                    value={municipality}
                    onChange={(e) =>
                      setMunicipality(e.target.value as Municipality | '')
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] focus:outline-none focus:border-[#5C111D]"
                  >
                    <option value="">-- اختر البلدية --</option>
                    {ANNABA_MUNICIPALITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                  {municipality && (
                    <p className="text-xs text-[#8E652A] flex items-center gap-1.5 pt-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        سعر التوصيل الثابت إلى بلدية {municipality}:{' '}
                        <strong className="tabular-nums">
                          {formatDzd(DELIVERY_FEE_DZD)}
                        </strong>
                      </span>
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="address"
                    className="block text-sm font-medium text-[#231417]"
                  >
                    العنوان بالتفصيل <span className="text-[#9B1C1C]">*</span>
                  </label>
                  <input
                    id="address"
                    type="text"
                    required
                    maxLength={300}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="الحي، الشارع، رقم العمارة أو معلم قريب..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] focus:outline-none focus:border-[#5C111D]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="notes"
                    className="block text-sm font-medium text-[#231417]"
                  >
                    ملاحظات إضافية (اختياري)
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="أي تفاصيل خاصة بالطلب أو التوصيل..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] focus:outline-none focus:border-[#5C111D]"
                  />
                </div>

                {/* Payment Method Display */}
                <div className="p-4 rounded-lg bg-[#FBF8F4] border border-[#E5D9CC] flex items-center gap-3">
                  <Banknote className="w-5 h-5 text-[#5C111D] shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#231417]">
                      طريقة الدفع: الدفع نقداً عند الاستلام
                    </p>
                    <p className="text-xs text-[#685658]">
                      تسدد المبلغ مباشرة لعامل التوصيل عند استلام طلبك.
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 px-6 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] transition-colors cursor-pointer"
                >
                  مراجعة الطلب قبل التأكيد
                </button>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-[#F0E6DB]">
                  <h2 className="font-display text-2xl font-bold text-[#231417]">
                    تأكيد بيانات الطلب
                  </h2>
                  <button
                    type="button"
                    onClick={() => setReviewMode(false)}
                    disabled={submitting}
                    className="text-xs font-semibold text-[#5C111D] hover:underline cursor-pointer"
                  >
                    تعديل البيانات
                  </button>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#685658]">الاسم الكامل</dt>
                    <dd className="font-medium text-[#231417] mt-0.5">
                      {customerName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#685658]">رقم الهاتف</dt>
                    <dd
                      className="font-medium text-[#231417] mt-0.5 tabular-nums w-fit"
                      dir="ltr"
                    >
                      {phone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#685658]">بلدية التوصيل</dt>
                    <dd className="font-medium text-[#231417] mt-0.5">
                      {municipality}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#685658]">طريقة الدفع</dt>
                    <dd className="font-medium text-[#231417] mt-0.5">
                      الدفع نقداً عند الاستلام
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#685658]">العنوان بالتفصيل</dt>
                    <dd className="font-medium text-[#231417] mt-0.5">
                      {address}
                    </dd>
                  </div>
                  {notes.trim() && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-[#685658]">ملاحظات</dt>
                      <dd className="text-[#4A3639] mt-0.5">{notes}</dd>
                    </div>
                  )}
                </dl>

                <div className="p-4 rounded-lg bg-[#FBF8F4] border border-[#E5D9CC] flex items-center gap-2.5 text-xs text-[#5C4A4C]">
                  <ShieldCheck className="w-4 h-4 text-[#5C111D] shrink-0" />
                  <span>
                    يتم التحقق تلقائياً من أسعار الأطباق وسعر التوصيل من قاعدة
                    بيانات المطعم عند تأكيد الطلب.
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleConfirmOrder}
                    className="flex-1 py-3.5 px-6 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? 'جاري إرسال الطلب...' : 'تأكيد وإرسال الطلب'}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setReviewMode(false)}
                    className="px-6 py-3.5 border border-[#E5D9CC] text-sm font-medium text-[#231417] rounded-lg hover:bg-[#F3ECE4] transition-colors cursor-pointer"
                  >
                    رجوع للتعديل
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Side Column: Order Summary */}
          <aside className="lg:col-span-5 bg-white border border-[#E5D9CC] rounded-xl p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#F0E6DB]">
              <h2 className="font-display text-2xl font-bold text-[#231417]">
                ملخص الطلب
              </h2>
              <button
                type="button"
                onClick={openDrawer}
                className="text-xs font-semibold text-[#5C111D] hover:underline cursor-pointer"
              >
                تعديل السلة
              </button>
            </div>

            <ul className="divide-y divide-[#F0E6DB] text-sm">
              {items.map((item) => {
                const isPending = item.isSandwich || item.price === null;
                return (
                  <li
                    key={item.dishId}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#231417] truncate">
                        {item.name}
                      </p>
                      {isPending ? (
                        <p className="text-xs text-[#8E652A] tabular-nums">
                          الكمية: {item.quantity} · السعر يحدد بعد التأكيد
                        </p>
                      ) : (
                        <p className="text-xs text-[#685658] tabular-nums">
                          {item.quantity} × {formatDzd(item.price as number)}
                        </p>
                      )}
                    </div>
                    {isPending ? (
                      <span className="text-xs font-semibold text-[#8E652A] whitespace-nowrap">
                        يُحدد بعد التأكيد
                      </span>
                    ) : (
                      <span className="font-semibold text-[#231417] tabular-nums whitespace-nowrap">
                        {formatDzd((item.price as number) * item.quantity)}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>

            {hasPendingPriceItems && (
              <div className="p-3.5 rounded-lg bg-[#FAF3E6] border border-[#E6CFA6] text-xs leading-relaxed text-[#7A541F] font-medium">
                {SANDWICH_PRICE_NOTICE}
              </div>
            )}

            <div className="pt-4 border-t border-[#E5D9CC] space-y-2.5 text-sm">
              {(!hasPendingPriceItems || subtotal > 0) && (
                <div className="flex items-center justify-between">
                  <span className="text-[#685658]">
                    {hasPendingPriceItems
                      ? 'مجموع الأطباق ذات السعر الثابت'
                      : 'مجموع الأطباق'}
                  </span>
                  <span className="font-semibold text-[#231417] tabular-nums">
                    {formatDzd(subtotal)}
                  </span>
                </div>
              )}

              {municipality ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[#685658]">
                      سعر التوصيل ({municipality})
                    </span>
                    <span className="font-semibold text-[#231417] tabular-nums">
                      {formatDzd(DELIVERY_FEE_DZD)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#E5D9CC] text-base font-bold">
                    <span className="text-[#231417]">
                      المجموع النهائي شاملاً التوصيل
                    </span>
                    {hasPendingPriceItems ? (
                      <span className="text-xs sm:text-sm text-[#8E652A] text-left">
                        يُحدد بعد تأكيد السعر
                      </span>
                    ) : (
                      <span className="text-lg text-[#5C111D] tabular-nums">
                        {formatDzd(grandTotal)}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#8E652A] bg-[#FAF3E6] border border-[#E6CFA6] rounded-lg p-3">
                  اختر بلدية التوصيل ليظهر سعر التوصيل والمجموع النهائي.
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
