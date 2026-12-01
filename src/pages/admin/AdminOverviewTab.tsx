import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Wallet,
} from 'lucide-react';
import { ORDER_STATUS_META } from '../../constants/restaurant';
import type { DailyMenu, Dish, Order } from '../../types';
import {
  formatDateKeyArabic,
  formatDzd,
  formatTimestampArabic,
} from '../../utils/algiersTime';

interface AdminOverviewTabProps {
  todayKey: string;
  todayMenu: DailyMenu | null;
  dishes: Dish[];
  orders: Order[];
  onNavigateTab: (tab: 'overview' | 'orders' | 'daily-menu' | 'dishes' | 'analytics') => void;
}

export function AdminOverviewTab({
  todayKey,
  todayMenu,
  dishes,
  orders,
  onNavigateTab,
}: AdminOverviewTabProps) {
  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const processingCount = orders.filter(
    (o) => o.status === 'confirmed' || o.status === 'shipped'
  ).length;
  const completedCount = orders.filter((o) => o.status === 'delivered').length;
  const pendingPriceCount = orders.filter(
    (o) =>
      o.status !== 'cancelled' &&
      (o.pricingStatus === 'pending_price' ||
        o.items.some((it) => it.pricePending === true))
  ).length;
  const totalSales = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (o.total ?? 0), 0);

  const todayAvailableCount = todayMenu?.items
    ? Object.values(todayMenu.items).filter((i) => i.available).length
    : 0;

  const recentOrders = orders.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#8E652A] font-medium">
            توقيت الجزائر · {formatDateKeyArabic(todayKey)}
          </p>
          <h1 className="font-display text-3xl font-bold text-[#231417] mt-1">
            نظرة عامة على المطعم
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('daily-menu')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#5C111D] text-white text-xs font-semibold rounded-lg hover:bg-[#420A13] transition-colors w-fit cursor-pointer"
        >
          <CalendarCheck className="w-4 h-4" />
          <span>إدارة قائمة اليوم</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5D9CC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#685658]">
            <span>الطلبات الجديدة</span>
            <Clock className="w-4 h-4 text-[#8E652A]" />
          </div>
          <p className="text-3xl font-bold text-[#231417] tabular-nums">
            {pendingCount}
          </p>
          <p className="text-xs text-[#685658]">في انتظار المعالجة والتأكيد</p>
        </div>

        <div className="bg-white border border-[#E5D9CC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#685658]">
            <span>قيد المعالجة والشحن</span>
            <ClipboardList className="w-4 h-4 text-[#5C111D]" />
          </div>
          <p className="text-3xl font-bold text-[#231417] tabular-nums">
            {processingCount}
          </p>
          <p className="text-xs text-[#685658]">مؤكدة أو في طريق التوصيل</p>
        </div>

        <div className="bg-white border border-[#E5D9CC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#685658]">
            <span>الطلبات المكتملة</span>
            <CheckCircle2 className="w-4 h-4 text-[#1F6340]" />
          </div>
          <p className="text-3xl font-bold text-[#231417] tabular-nums">
            {completedCount}
          </p>
          <p className="text-xs text-[#685658]">تم تسليمها بنجاح</p>
        </div>

        <div className="bg-white border border-[#E5D9CC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#685658]">
            <span>إجمالي المبيعات</span>
            <Wallet className="w-4 h-4 text-[#B48642]" />
          </div>
          <p className="text-2xl font-bold text-[#5C111D] tabular-nums">
            {formatDzd(totalSales)}
          </p>
          <p className="text-xs text-[#685658]">إجمالي الطلبات غير الملغاة</p>
        </div>
      </div>

      {/* Pending Price Alert Banner */}
      {pendingPriceCount > 0 && (
        <div className="bg-[#FAF3E6] border border-[#E6CFA6] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-semibold text-[#7A541F]">
            يوجد حالياً {pendingPriceCount} طلب سندويتشات ينتظر تحديد السعر والاتصال
            بالزبون لتأكيده.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="px-4 py-2 text-xs font-semibold bg-[#8E652A] text-white rounded-lg hover:bg-[#735121] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            مراجعة وتحديد الأسعار
          </button>
        </div>
      )}

      {/* Today's Menu Status Banner */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#231417]">
            حالة قائمة اليوم ({todayKey})
          </p>
          <p className="text-xs text-[#685658]">
            {todayMenu?.published
              ? `القائمة منشورة حالياً وتضم ${todayAvailableCount} طبقاً متوفراً للزبائن من أصل ${dishes.length} طبقاً في المكتبة الدائمة.`
              : `لم يتم نشر قائمة اليوم بعد. اختر الأطباق المتوفرة اليوم من المكتبة الدائمة (${dishes.length} طبق) ثم انشرها.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('daily-menu')}
          className="px-4 py-2 text-xs font-semibold border border-[#5C111D] text-[#5C111D] rounded-lg hover:bg-[#5C111D] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {todayMenu?.published ? 'تعديل قائمة اليوم' : 'إعداد ونشر قائمة اليوم'}
        </button>
      </div>

      {/* Recent Orders Table */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5D9CC] flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#231417]">
            أحدث الطلبات
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('orders')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C111D] hover:underline cursor-pointer"
          >
            <span>عرض جميع الطلبات</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#685658]">
            لا توجد طلبات مسجلة بعد. ستظهر الطلبات هنا فور إرسالها من الزبائن.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#FBF8F4] text-xs text-[#685658] border-b border-[#E5D9CC]">
                <tr>
                  <th className="py-3 px-4 font-medium">رقم الطلب</th>
                  <th className="py-3 px-4 font-medium">الزبون</th>
                  <th className="py-3 px-4 font-medium">البلدية</th>
                  <th className="py-3 px-4 font-medium">المجموع</th>
                  <th className="py-3 px-4 font-medium">الحالة</th>
                  <th className="py-3 px-4 font-medium">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E6DB]">
                {recentOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  return (
                    <tr
                      key={order.id}
                      onClick={() => onNavigateTab('orders')}
                      className="hover:bg-[#FBF8F4] transition-colors cursor-pointer"
                    >
                      <td
                        className="py-3 px-4 font-semibold text-[#231417] tabular-nums whitespace-nowrap"
                        dir="ltr"
                      >
                        {order.orderNumber}
                      </td>
                      <td className="py-3 px-4 text-[#231417]">
                        {order.customerName}
                      </td>
                      <td className="py-3 px-4 text-[#685658]">
                        {order.municipality}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#5C111D] tabular-nums whitespace-nowrap">
                        {order.total !== null ? (
                          formatDzd(order.total)
                        ) : (
                          <span className="text-xs text-[#8E652A]">
                            بانتظار تحديد السعر
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold ${meta.textClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#685658] tabular-nums whitespace-nowrap">
                        {formatTimestampArabic(order.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
