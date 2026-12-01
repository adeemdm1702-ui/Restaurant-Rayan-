import { BarChart3, CalendarDays, TrendingUp, Utensils } from 'lucide-react';
import { useMemo } from 'react';
import type { Order } from '../../types';
import { formatDateKeyArabic, formatDzd } from '../../utils/algiersTime';

interface AdminAnalyticsTabProps {
  todayKey: string;
  orders: Order[];
}

export function AdminAnalyticsTab({ todayKey, orders }: AdminAnalyticsTabProps) {
  const analytics = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const todayOrders = orders.filter((o) => o.menuDate === todayKey);
    const todayValidOrders = todayOrders.filter((o) => o.status !== 'cancelled');

    const dailyOrdersCount = todayOrders.length;
    const dailySales = todayValidOrders.reduce((s, o) => s + (o.total ?? 0), 0);
    const totalSales = validOrders.reduce((s, o) => s + (o.total ?? 0), 0);

    // Aggregate top ordered dishes
    const dishStatsMap = new Map<
      string,
      { name: string; quantity: number; revenue: number }
    >();

    for (const order of validOrders) {
      for (const item of order.items) {
        const key = item.name;
        const current = dishStatsMap.get(key) ?? {
          name: item.name,
          quantity: 0,
          revenue: 0,
        };
        current.quantity += item.quantity;
        current.revenue += item.lineTotal ?? 0;
        dishStatsMap.set(key, current);
      }
    }

    const topDishes = Array.from(dishStatsMap.values())
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 10);

    // Aggregate daily breakdown by menuDate
    const byDateMap = new Map<
      string,
      { dateKey: string; ordersCount: number; validCount: number; revenue: number }
    >();
    for (const order of orders) {
      const k = order.menuDate;
      const cur = byDateMap.get(k) ?? {
        dateKey: k,
        ordersCount: 0,
        validCount: 0,
        revenue: 0,
      };
      cur.ordersCount += 1;
      if (order.status !== 'cancelled') {
        cur.validCount += 1;
        cur.revenue += order.total ?? 0;
      }
      byDateMap.set(k, cur);
    }

    const dailyBreakdown = Array.from(byDateMap.values()).sort((a, b) =>
      b.dateKey.localeCompare(a.dateKey)
    );

    return {
      dailyOrdersCount,
      dailySales,
      totalSales,
      totalValidCount: validOrders.length,
      topDishes,
      dailyBreakdown,
    };
  }, [orders, todayKey]);

  const maxTopQty = analytics.topDishes[0]?.quantity ?? 1;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-[#8E652A] font-medium">
          توقيت الجزائر · {formatDateKeyArabic(todayKey)}
        </p>
        <h1 className="font-display text-3xl font-bold text-[#231417] mt-1">
          الإحصائيات والمبيعات
        </h1>
      </div>

      {/* Primary Analytics KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5D9CC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#685658]">
            <span>عدد الطلبات اليومية</span>
            <CalendarDays className="w-4 h-4 text-[#5C111D]" />
          </div>
          <p className="text-3xl font-bold text-[#231417] tabular-nums">
            {analytics.dailyOrdersCount}
          </p>
          <p className="text-xs text-[#685658]">طلبات يوم {todayKey}</p>
        </div>

        <div className="bg-white border border-[#E5D9CC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#685658]">
            <span>المبيعات اليومية</span>
            <TrendingUp className="w-4 h-4 text-[#1F6340]" />
          </div>
          <p className="text-2xl font-bold text-[#1F6340] tabular-nums">
            {formatDzd(analytics.dailySales)}
          </p>
          <p className="text-xs text-[#685658]">مبيعات اليوم (باستثناء الملغاة)</p>
        </div>

        <div className="bg-white border border-[#E5D9CC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#685658]">
            <span>إجمالي المبيعات</span>
            <BarChart3 className="w-4 h-4 text-[#B48642]" />
          </div>
          <p className="text-2xl font-bold text-[#5C111D] tabular-nums">
            {formatDzd(analytics.totalSales)}
          </p>
          <p className="text-xs text-[#685658] tabular-nums">
            من إجمالي {analytics.totalValidCount} طلباً فعالاً
          </p>
        </div>
      </div>

      {/* Most Ordered Dishes */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-[#F0E6DB] pb-3">
          <Utensils className="w-5 h-5 text-[#5C111D]" />
          <h2 className="font-display text-2xl font-bold text-[#231417]">
            أكثر الأطباق طلباً
          </h2>
        </div>

        {analytics.topDishes.length === 0 ? (
          <p className="text-sm text-[#685658] py-4 text-center">
            ستظهر إحصائيات الأطباق الأكثر طلباً تلقائياً بمجرد استقبال الطلبات.
          </p>
        ) : (
          <div className="space-y-4">
            {analytics.topDishes.map((dish, idx) => {
              const widthPct = Math.max(8, Math.round((dish.quantity / maxTopQty) * 100));
              return (
                <div key={dish.name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-[#231417]">
                      <span className="text-xs text-[#8E652A] tabular-nums ml-2">
                        {idx + 1}.
                      </span>
                      {dish.name}
                    </span>
                    <div className="flex items-center gap-3 text-xs tabular-nums shrink-0">
                      <span className="font-semibold text-[#231417]">
                        {dish.quantity} طلب
                      </span>
                      <span className="text-[#685658]">
                        ({formatDzd(dish.revenue)})
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-[#F3ECE4] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#5C111D] rounded-full transition-all duration-300"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Daily Breakdown Table */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5D9CC]">
          <h2 className="font-display text-xl font-bold text-[#231417]">
            سجل المبيعات اليومي
          </h2>
        </div>

        {analytics.dailyBreakdown.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#685658]">
            لا توجد بيانات مبيعات يومية مسجلة بعد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#FBF8F4] text-xs text-[#685658] border-b border-[#E5D9CC]">
                <tr>
                  <th className="py-3 px-5 font-medium">التاريخ</th>
                  <th className="py-3 px-5 font-medium">إجمالي الطلبات</th>
                  <th className="py-3 px-5 font-medium">الطلبات الفعالة</th>
                  <th className="py-3 px-5 font-medium">المبيعات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E6DB]">
                {analytics.dailyBreakdown.map((row) => (
                  <tr key={row.dateKey} className="hover:bg-[#FBF8F4]">
                    <td className="py-3 px-5 font-medium text-[#231417] tabular-nums">
                      {row.dateKey}
                    </td>
                    <td className="py-3 px-5 tabular-nums text-[#4A3639]">
                      {row.ordersCount}
                    </td>
                    <td className="py-3 px-5 tabular-nums text-[#1F6340]">
                      {row.validCount}
                    </td>
                    <td className="py-3 px-5 font-bold text-[#5C111D] tabular-nums">
                      {formatDzd(row.revenue)}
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
