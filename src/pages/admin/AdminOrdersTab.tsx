import { Eye, MapPin, Phone, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ORDER_STATUS_META } from '../../constants/restaurant';
import { updateOrderStatus } from '../../services/restaurantApi';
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

interface AdminOrdersTabProps {
  orders: Order[];
}

export function AdminOrdersTab({ orders }: AdminOrdersTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'status'>('date_desc');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = orders.filter((order) => {
      const matchesStatus =
        statusFilter === 'all' || order.status === statusFilter;
      const matchesSearch =
        !q ||
        order.orderNumber.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q);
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

  const handleChangeStatus = async (order: Order, nextStatus: OrderStatus) => {
    if (order.status === nextStatus) return;
    setUpdatingId(order.id);
    setFeedbackMsg(null);
    try {
      await updateOrderStatus(order, nextStatus);
      setFeedbackMsg(
        `تم تحديث حالة الطلب ${order.orderNumber} إلى "${ORDER_STATUS_META[nextStatus].label}".`
      );
    } catch {
      setFeedbackMsg('تعذر تحديث حالة الطلب. يرجى المحاولة مجدداً.');
    } finally {
      setUpdatingId(null);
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
            placeholder="ابحث برقم الطلب أو رقم الهاتف أو اسم الزبون..."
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
                  <th className="py-3.5 px-4 font-medium">البلدية</th>
                  <th className="py-3.5 px-4 font-medium">المجموع</th>
                  <th className="py-3.5 px-4 font-medium">الحالة</th>
                  <th className="py-3.5 px-4 font-medium">التاريخ</th>
                  <th className="py-3.5 px-4 font-medium">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E6DB]">
                {filteredOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-[#FBF8F4] transition-colors"
                    >
                      <td
                        className="py-3.5 px-4 font-bold text-[#231417] tabular-nums whitespace-nowrap"
                        dir="ltr"
                      >
                        {order.orderNumber}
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
                      </td>
                      <td className="py-3.5 px-4 text-[#4A3639]">
                        {order.municipality}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#5C111D] tabular-nums whitespace-nowrap">
                        {formatDzd(order.total)}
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E5D9CC] rounded-lg text-[#231417] hover:bg-[#F3ECE4] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>التفاصيل</span>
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

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#231417]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="تفاصيل الطلب"
        >
          <div className="bg-white border border-[#E5D9CC] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E5D9CC] flex items-center justify-between sticky top-0 bg-white">
              <div>
                <p className="text-xs text-[#685658]">تفاصيل الطلب</p>
                <h2
                  className="text-xl font-bold text-[#5C111D] tabular-nums"
                  dir="ltr"
                >
                  {selectedOrder.orderNumber}
                </h2>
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
              {/* Customer Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg p-4">
                <div>
                  <p className="text-xs text-[#685658]">اسم الزبون</p>
                  <p className="font-semibold text-[#231417] mt-0.5">
                    {selectedOrder.customerName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#685658]">رقم الهاتف</p>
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

              {/* Dishes Ordered */}
              <div className="space-y-3">
                <h3 className="font-semibold text-[#231417]">الأطباق المطلوبة</h3>
                <ul className="divide-y divide-[#F0E6DB] border border-[#E5D9CC] rounded-lg px-4">
                  {selectedOrder.items.map((item, i) => (
                    <li
                      key={`${item.dishId}-${i}`}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-[#231417]">{item.name}</p>
                        <p className="text-xs text-[#685658] tabular-nums">
                          {item.quantity} × {formatDzd(item.unitPrice)}
                        </p>
                      </div>
                      <span className="font-semibold text-[#231417] tabular-nums">
                        {formatDzd(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Totals */}
              <div className="space-y-2 border-t border-[#E5D9CC] pt-4">
                <div className="flex justify-between">
                  <span className="text-[#685658]">مجموع الأطباق</span>
                  <span className="tabular-nums font-medium">
                    {formatDzd(selectedOrder.subtotal)}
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
                  <span className="text-[#5C111D] tabular-nums">
                    {formatDzd(selectedOrder.total)}
                  </span>
                </div>
              </div>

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
                        disabled={updatingId === selectedOrder.id}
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
