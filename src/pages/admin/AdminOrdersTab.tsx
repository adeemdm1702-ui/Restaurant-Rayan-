import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  MapPin,
  Phone,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ORDER_STATUS_META } from '../../constants/restaurant';
import {
  updateOrderSandwichPrices,
  updateOrderStatus,
} from '../../services/restaurantApi';
import type { Order, OrderStatus } from '../../types';
import { formatDzd, formatTimestampArabic } from '../../utils/algiersTime';

const ALL_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

const STATUS_SORT_PRIORITY: Record<OrderStatus, number> = {
  pending: 1,
  confirmed: 2,
  shipped: 3,
  delivered: 4,
  cancelled: 5,
};

function isOrderPendingPrice(order: Order): boolean {
  return (
    order.pricingStatus === 'pending_price' ||
    order.items.some((item) => item.pricePending === true)
  );
}

function orderHasSandwiches(order: Order): boolean {
  return order.items.some((item) => item.isSandwich === true);
}

interface AdminOrdersTabProps {
  orders: Order[];
}

export function AdminOrdersTab({ orders }: AdminOrdersTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    OrderStatus | 'all' | 'pending_price'
  >('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'status'>('date_desc');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable sandwich unit prices keyed by item index in selectedOrder.items
  const [sandwichPrices, setSandwichPrices] = useState<Record<number, string>>({});
  const [savingPrices, setSavingPrices] = useState(false);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  useEffect(() => {
    if (!selectedOrder) {
      setSandwichPrices({});
      return;
    }
    const next: Record<number, string> = {};
    selectedOrder.items.forEach((item, idx) => {
      if (item.isSandwich) {
        next[idx] = item.unitPrice !== null ? String(item.unitPrice) : '';
      }
    });
    setSandwichPrices(next);
    setErrorMsg(null);
  }, [selectedOrder?.id, selectedOrder?.updatedAt]);

  const pendingPriceOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== 'cancelled' && isOrderPendingPrice(o)
      ).length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = orders.filter((order) => {
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'pending_price'
          ? order.status !== 'cancelled' && isOrderPendingPrice(order)
          : order.status === statusFilter;
      const matchesSearch =
        !q ||
        order.orderNumber.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.items.some((it) => it.name.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });

    return [...list].sort((a, b) => {
      const timeA = a.createdAt?.toMillis?.() ?? 0;
      const timeB = b.createdAt?.toMillis?.() ?? 0;
      if (sortBy === 'date_asc') return timeA - timeB;
      if (sortBy === 'status') {
        const diff = STATUS_SORT_PRIORITY[a.status] - STATUS_SORT_PRIORITY[b.status];
        return diff !== 0 ? diff : timeB - timeA;
      }
      return timeB - timeA;
    });
  }, [orders, searchQuery, statusFilter, sortBy]);

  // Live preview of recalculated totals in modal when admin types sandwich prices
  const pricingPreview = useMemo(() => {
    if (!selectedOrder) return null;
    let computedSub = 0;
    let allPriced = true;
    for (let idx = 0; idx < selectedOrder.items.length; idx += 1) {
      const item = selectedOrder.items[idx];
      if (!item.isSandwich) {
        computedSub += item.lineTotal ?? 0;
      } else {
        const parsed = Number(sandwichPrices[idx]);
        if (
          sandwichPrices[idx]?.trim() &&
          Number.isFinite(parsed) &&
          parsed >= 50
        ) {
          computedSub += Math.round(parsed) * item.quantity;
        } else {
          allPriced = false;
        }
      }
    }
    return {
      allPriced,
      subtotal: computedSub,
      total: allPriced ? computedSub + selectedOrder.deliveryFee : null,
    };
  }, [selectedOrder, sandwichPrices]);

  const handleChangeStatus = async (order: Order, nextStatus: OrderStatus) => {
    if (order.status === nextStatus) return;
    if (
      (nextStatus === 'confirmed' ||
        nextStatus === 'shipped' ||
        nextStatus === 'delivered') &&
      isOrderPendingPrice(order)
    ) {
      setErrorMsg(
        `الطلب ${order.orderNumber} ينتظر تحديد سعر السندويتش أولاً. افتح تفاصيل الطلب وأدخل السعر المتفق عليه مع الزبون ثم أكّد الطلب.`
      );
      setSelectedOrderId(order.id);
      return;
    }

    setUpdatingId(order.id);
    setFeedbackMsg(null);
    setErrorMsg(null);
    try {
      await updateOrderStatus(order, nextStatus);
      setFeedbackMsg(
        `تم تحديث حالة الطلب ${order.orderNumber} إلى "${ORDER_STATUS_META[nextStatus].label}".`
      );
    } catch {
      setErrorMsg('تعذر تحديث حالة الطلب. يرجى المحاولة مجدداً.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveSandwichPrices = async (confirmOrder: boolean) => {
    if (!selectedOrder) return;
    const numericPrices: Record<number, number> = {};

    for (let idx = 0; idx < selectedOrder.items.length; idx += 1) {
      const item = selectedOrder.items[idx];
      if (!item.isSandwich) continue;
      const raw = (sandwichPrices[idx] ?? '').trim();
      const parsed = Number(raw);
      if (!raw || !Number.isFinite(parsed) || parsed < 50 || parsed > 100000) {
        setErrorMsg(
          `يرجى إدخال سعر صحيح (50 دج على الأقل) لصنف "${item.name}".`
        );
        return;
      }
      numericPrices[idx] = Math.round(parsed);
    }

    setSavingPrices(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const updated = await updateOrderSandwichPrices(
        selectedOrder,
        numericPrices,
        confirmOrder
      );
      setFeedbackMsg(
        confirmOrder
          ? `تم تحديد سعر السندويتشات وتحديث المجموع النهائي (${formatDzd(
              updated.total ?? 0
            )}) وتأكيد الطلب ${selectedOrder.orderNumber} بنجاح.`
          : `تم حفظ أسعار السندويتشات وتحديث المجموع النهائي (${formatDzd(
              updated.total ?? 0
            )}) للطلب ${selectedOrder.orderNumber}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'تعذر حفظ أسعار السندويتشات. يرجى التحقق من القيم والمحاولة مجدداً.'
      );
    } finally {
      setSavingPrices(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#231417]">
            إدارة الطلبات
          </h1>
          <p className="text-xs text-[#685658] mt-1 tabular-nums">
            إجمالي الطلبات المعروضة: {filteredOrders.length} من أصل {orders.length}
            {pendingPriceOrdersCount > 0
              ? ` · ${pendingPriceOrdersCount} بانتظار تحديد السعر`
              : ''}
          </p>
        </div>

        {/* Sort Selector */}
        <div className="flex items-center gap-2">
          <label htmlFor="orderSort" className="text-xs text-[#685658]">
            الترتيب:
          </label>
          <select
            id="orderSort"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'date_desc' | 'date_asc' | 'status')
            }
            className="px-3 py-2 text-xs bg-white border border-[#E5D9CC] rounded-lg text-[#231417] focus:outline-none focus:border-[#5C111D]"
          >
            <option value="date_desc">الأحدث أولاً</option>
            <option value="date_asc">الأقدم أولاً</option>
            <option value="status">حسب الحالة</option>
          </select>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl p-4 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#685658] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث برقم الطلب أو رقم الهاتف أو اسم الزبون أو نوع السندويتش..."
            className="w-full pr-10 pl-4 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg text-[#231417] focus:outline-none focus:border-[#5C111D]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              statusFilter === 'all'
                ? 'bg-[#5C111D] text-white'
                : 'bg-[#F3ECE4] text-[#4A3639] hover:bg-[#E8DDD0]'
            }`}
          >
            الكل ({orders.length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('pending_price')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums border ${
              statusFilter === 'pending_price'
                ? 'bg-[#8E652A] text-white border-[#8E652A]'
                : 'bg-[#FAF3E6] text-[#8E652A] border-[#E6CFA6] hover:bg-[#F3E4C6]'
            }`}
          >
            بانتظار تحديد السعر ({pendingPriceOrdersCount})
          </button>

          {ALL_STATUSES.map((st) => {
            const count = orders.filter((o) => o.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                  active
                    ? 'bg-[#5C111D] text-white'
                    : 'bg-[#F3ECE4] text-[#4A3639] hover:bg-[#E8DDD0]'
                }`}
              >
                {ORDER_STATUS_META[st].label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {feedbackMsg && (
        <div className="p-3.5 rounded-lg bg-[#EDF7F1] border border-[#C0E2CE] text-xs font-medium text-[#1F6340]">
          {feedbackMsg}
        </div>
      )}

      {errorMsg && !selectedOrder && (
        <div className="p-3.5 rounded-lg bg-[#FDF2F2] border border-[#F3C6C6] text-xs font-medium text-[#9B1C1C]">
          {errorMsg}
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#685658]">
            لا توجد طلبات مطابقة للبحث أو التصفية الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#FBF8F4] text-xs text-[#685658] border-b border-[#E5D9CC]">
                <tr>
                  <th className="py-3.5 px-4 font-medium">رقم الطلب</th>
                  <th className="py-3.5 px-4 font-medium">الزبون والهاتف</th>
                  <th className="py-3.5 px-4 font-medium">الأصناف</th>
                  <th className="py-3.5 px-4 font-medium">المجموع</th>
                  <th className="py-3.5 px-4 font-medium">الحالة</th>
                  <th className="py-3.5 px-4 font-medium">التاريخ</th>
                  <th className="py-3.5 px-4 font-medium">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E6DB]">
                {filteredOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const awaitingPrice =
                    order.status !== 'cancelled' && isOrderPendingPrice(order);
                  const sandwichItems = order.items.filter((i) => i.isSandwich);
                  return (
                    <tr
                      key={order.id}
                      className={`transition-colors ${
                        awaitingPrice
                          ? 'bg-[#FFFDF8] hover:bg-[#FAF3E6]/60'
                          : 'hover:bg-[#FBF8F4]'
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p
                          className="font-bold text-[#231417] tabular-nums w-fit"
                          dir="ltr"
                        >
                          {order.orderNumber}
                        </p>
                        {awaitingPrice && (
                          <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 text-[11px] font-semibold bg-[#FAF3E6] text-[#8E652A] border border-[#E6CFA6] rounded">
                            <AlertTriangle className="w-3 h-3" />
                            <span>بانتظار تحديد السعر</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#231417]">
                          {order.customerName}
                        </p>
                        <p
                          className="text-xs text-[#685658] tabular-nums w-fit"
                          dir="ltr"
                        >
                          {order.phone}
                        </p>
                        <p className="text-[11px] text-[#8E652A]">
                          {order.municipality}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4A3639]">
                        <p className="tabular-nums font-medium">
                          {order.items.reduce((s, it) => s + it.quantity, 0)} صنف
                        </p>
                        {sandwichItems.length > 0 && (
                          <p className="text-[11px] text-[#5C111D] mt-0.5">
                            سندويتش:{' '}
                            {sandwichItems
                              .map(
                                (s) =>
                                  `${s.sandwichType ?? s.name} (×${s.quantity})`
                              )
                              .join('، ')}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {order.total !== null ? (
                          <span className="font-bold text-[#5C111D] tabular-nums">
                            {formatDzd(order.total)}
                          </span>
                        ) : (
                          <div>
                            <span className="text-xs font-bold text-[#8E652A]">
                              بانتظار التسعير
                            </span>
                            {order.subtotal !== null && (
                              <p className="text-[11px] text-[#685658] tabular-nums">
                                ثابت: {formatDzd(order.subtotal)}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          aria-label={`تغيير حالة الطلب ${order.orderNumber}`}
                          disabled={updatingId === order.id}
                          value={order.status}
                          onChange={(e) =>
                            void handleChangeStatus(
                              order,
                              e.target.value as OrderStatus
                            )
                          }
                          className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer focus:outline-none ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#685658] tabular-nums whitespace-nowrap">
                        {formatTimestampArabic(order.createdAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                            awaitingPrice
                              ? 'bg-[#5C111D] text-white border-[#5C111D] hover:bg-[#420A13]'
                              : 'border-[#E5D9CC] text-[#231417] hover:bg-[#F3ECE4]'
                          }`}
                        >
                          {awaitingPrice ? (
                            <>
                              <Wallet className="w-3.5 h-3.5" />
                              <span>تحديد السعر</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>التفاصيل</span>
                            </>
                          )}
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

      {/* Order Details & Sandwich Pricing Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#231417]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="تفاصيل الطلب"
        >
          <div className="bg-white border border-[#E5D9CC] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E5D9CC] flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex flex-wrap items-center gap-2.5">
                <div>
                  <p className="text-xs text-[#685658]">تفاصيل الطلب</p>
                  <h2
                    className="text-xl font-bold text-[#5C111D] tabular-nums"
                    dir="ltr"
                  >
                    {selectedOrder.orderNumber}
                  </h2>
                </div>
                {isOrderPendingPrice(selectedOrder) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#FAF3E6] text-[#8E652A] border border-[#E6CFA6] rounded-lg">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>ينتظر تحديد سعر السندويتش</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#685658] hover:bg-[#F3ECE4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 text-sm">
              {errorMsg && (
                <div className="p-3.5 rounded-lg bg-[#FDF2F2] border border-[#F3C6C6] text-xs font-medium text-[#9B1C1C]">
                  {errorMsg}
                </div>
              )}

              {/* Customer Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg p-4">
                <div>
                  <p className="text-xs text-[#685658]">اسم الزبون</p>
                  <p className="font-semibold text-[#231417] mt-0.5">
                    {selectedOrder.customerName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#685658]">رقم الهاتف (للاتصال والاتفاق على السعر)</p>
                  <a
                    href={`tel:${selectedOrder.phone}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#5C111D] hover:underline mt-0.5 tabular-nums"
                    dir="ltr"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{selectedOrder.phone}</span>
                  </a>
                </div>
                <div>
                  <p className="text-xs text-[#685658]">البلدية</p>
                  <p className="font-medium text-[#231417] mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#8E652A]" />
                    <span>{selectedOrder.municipality}</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#685658]">تاريخ الطلب</p>
                  <p className="font-medium text-[#231417] mt-0.5 tabular-nums">
                    {formatTimestampArabic(selectedOrder.createdAt)}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-[#685658]">العنوان بالتفصيل</p>
                  <p className="font-medium text-[#231417] mt-0.5">
                    {selectedOrder.address}
                  </p>
                </div>
                {selectedOrder.notes && (
                  <div className="sm:col-span-2">
                    <p className="text-xs text-[#685658]">ملاحظات الزبون</p>
                    <p className="text-[#4A3639] mt-0.5">{selectedOrder.notes}</p>
                  </div>
                )}
              </div>

              {/* Dishes & Sandwiches Ordered */}
              <div className="space-y-3">
                <h3 className="font-semibold text-[#231417]">
                  الأطباق والسندويتشات المطلوبة
                </h3>
                <ul className="divide-y divide-[#F0E6DB] border border-[#E5D9CC] rounded-lg px-4">
                  {selectedOrder.items.map((item, idx) => {
                    const isSandwich = item.isSandwich === true;
                    const enteredPrice = Number(sandwichPrices[idx]);
                    const validEntered =
                      isSandwich &&
                      (sandwichPrices[idx] ?? '').trim() !== '' &&
                      Number.isFinite(enteredPrice) &&
                      enteredPrice >= 50;

                    return (
                      <li key={`${item.dishId}-${idx}`} className="py-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-[#231417]">
                                {item.name}
                              </p>
                              {isSandwich && (
                                <span className="px-2 py-0.5 text-[11px] font-semibold bg-[#F9EDEF] text-[#5C111D] border border-[#E4C2C7] rounded">
                                  سندويتش · النوع: {item.sandwichType}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#685658] tabular-nums mt-0.5">
                              {isSandwich
                                ? `الكمية المطلوبة: ${item.quantity}`
                                : `${item.quantity} × ${formatDzd(
                                    item.unitPrice ?? 0
                                  )}`}
                            </p>
                          </div>

                          <span className="font-semibold text-[#231417] tabular-nums whitespace-nowrap">
                            {isSandwich ? (
                              validEntered ? (
                                formatDzd(Math.round(enteredPrice) * item.quantity)
                              ) : (
                                <span className="text-xs text-[#8E652A]">
                                  بانتظار السعر
                                </span>
                              )
                            ) : (
                              formatDzd(item.lineTotal ?? 0)
                            )}
                          </span>
                        </div>

                        {isSandwich && (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-[#FAF3E6]/60 border border-[#E6CFA6] rounded-lg p-3">
                            <label
                              htmlFor={`sandwich-price-${idx}`}
                              className="text-xs font-semibold text-[#7A541F] sm:flex-1"
                            >
                              سعر سندويتش ({item.sandwichType}) للوحدة الواحدة (دج):
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                id={`sandwich-price-${idx}`}
                                type="number"
                                min={50}
                                max={100000}
                                step={50}
                                dir="ltr"
                                value={sandwichPrices[idx] ?? ''}
                                onChange={(e) =>
                                  setSandwichPrices((prev) => ({
                                    ...prev,
                                    [idx]: e.target.value,
                                  }))
                                }
                                placeholder="مثال: 450"
                                className="w-32 px-3 py-1.5 text-sm text-right bg-white border border-[#D8C7B4] rounded-lg tabular-nums focus:outline-none focus:border-[#5C111D]"
                              />
                              <span className="text-xs text-[#685658]">دج</span>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Totals (Live Recalculated Preview for Sandwich Orders) */}
              <div className="space-y-2 border-t border-[#E5D9CC] pt-4">
                <div className="flex justify-between">
                  <span className="text-[#685658]">مجموع الأطباق والسندويتشات</span>
                  <span className="tabular-nums font-medium">
                    {pricingPreview && pricingPreview.subtotal > 0
                      ? formatDzd(pricingPreview.subtotal)
                      : 'بانتظار تحديد السعر'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#685658]">سعر التوصيل</span>
                  <span className="tabular-nums font-medium">
                    {formatDzd(selectedOrder.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#F0E6DB] text-base font-bold">
                  <span>المجموع النهائي (الدفع عند الاستلام)</span>
                  {pricingPreview?.total !== null &&
                  pricingPreview?.total !== undefined ? (
                    <span className="text-[#5C111D] tabular-nums">
                      {formatDzd(pricingPreview.total)}
                    </span>
                  ) : (
                    <span className="text-sm text-[#8E652A]">
                      أدخل أسعار السندويتشات لحساب المجموع النهائي
                    </span>
                  )}
                </div>
              </div>

              {/* Sandwich Pricing Save & Confirm Controls */}
              {orderHasSandwiches(selectedOrder) && (
                <div className="bg-[#FBF8F4] border border-[#E5D9CC] rounded-xl p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#231417]">
                    اعتماد أسعار السندويتشات وتأكيد الطلب بعد الاتفاق مع الزبون
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={savingPrices}
                      onClick={() => void handleSaveSandwichPrices(true)}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#5C111D] text-white text-xs font-semibold rounded-lg hover:bg-[#420A13] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {savingPrices
                          ? 'جاري الحفظ...'
                          : 'حفظ السعر وتحديث المجموع وتأكيد الطلب'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={savingPrices}
                      onClick={() => void handleSaveSandwichPrices(false)}
                      className="px-4 py-2.5 border border-[#5C111D] text-[#5C111D] text-xs font-semibold rounded-lg hover:bg-[#5C111D] hover:text-white disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      حفظ السعر وتحديث المجموع فقط
                    </button>
                  </div>
                </div>
              )}

              {/* Status Action Buttons */}
              <div className="space-y-2.5 border-t border-[#E5D9CC] pt-4">
                <p className="text-xs font-semibold text-[#685658]">
                  تحديث حالة الطلب (ينعكس فوراً في صفحة تتبع الزبون)
                </p>
                <div className="flex flex-wrap gap-2">
                  {ALL_STATUSES.map((st) => {
                    const active = selectedOrder.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={updatingId === selectedOrder.id || savingPrices}
                        onClick={() => void handleChangeStatus(selectedOrder, st)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#5C111D] text-white border-[#5C111D]'
                            : 'bg-white text-[#231417] border-[#E5D9CC] hover:bg-[#F3ECE4]'
                        }`}
                      >
                        {ORDER_STATUS_META[st].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
