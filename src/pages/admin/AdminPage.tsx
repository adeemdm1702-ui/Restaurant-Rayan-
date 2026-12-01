import {
  BarChart3,
  CalendarCheck,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_SANDWICH_IMAGE_URL,
  RESTAURANT_ASSETS,
  RESTAURANT_INFO,
} from '../../constants/restaurant';
import { useAuth } from '../../context/AuthContext';
import {
  subscribeDailyMenuArchive,
  subscribeDishes,
  subscribeOrders,
  subscribeSandwichSettings,
  subscribeTodayMenu,
} from '../../services/restaurantApi';
import type { DailyMenu, Dish, Order } from '../../types';
import { getAlgiersDateKey } from '../../utils/algiersTime';
import { AdminAnalyticsTab } from './AdminAnalyticsTab';
import { AdminDailyMenuTab } from './AdminDailyMenuTab';
import { AdminDishesTab } from './AdminDishesTab';
import { AdminLogin } from './AdminLogin';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminOverviewTab } from './AdminOverviewTab';

type AdminTab = 'overview' | 'orders' | 'daily-menu' | 'dishes' | 'analytics';

const SIDEBAR_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'لوحة المعلومات', icon: LayoutDashboard },
  { id: 'orders', label: 'إدارة الطلبات', icon: ClipboardList },
  { id: 'daily-menu', label: 'قائمة اليوم والأرشيف', icon: CalendarCheck },
  { id: 'dishes', label: 'مكتبة الأطباق الدائمة', icon: UtensilsCrossed },
  { id: 'analytics', label: 'الإحصائيات والمبيعات', icon: BarChart3 },
];

export function AdminPage() {
  const { user, loading: authLoading, isAdmin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [todayKey, setTodayKey] = useState(() => getAlgiersDateKey());
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [todayMenu, setTodayMenu] = useState<DailyMenu | null>(null);
  const [menuArchive, setMenuArchive] = useState<DailyMenu[]>([]);
  const [sandwichImageUrl, setSandwichImageUrl] = useState<string>(
    DEFAULT_SANDWICH_IMAGE_URL
  );
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Refresh Africa/Algiers dateKey every minute
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getAlgiersDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Attach admin Firestore listeners ONLY after verified admin authentication
  useEffect(() => {
    if (!isAdmin) {
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    setDataError(null);

    let dishesLoaded = false;
    let ordersLoaded = false;
    const markReady = () => {
      if (dishesLoaded && ordersLoaded) setDataLoading(false);
    };

    const unsubDishes = subscribeDishes(
      (list) => {
        setDishes(list);
        dishesLoaded = true;
        markReady();
      },
      (err) => {
        console.error('Admin dishes subscription error:', err);
        setDataError('تعذر تحميل مكتبة الأطباق. تأكد من قواعد Firestore.');
        setDataLoading(false);
      }
    );

    const unsubOrders = subscribeOrders(
      (list) => {
        setOrders(list);
        ordersLoaded = true;
        markReady();
      },
      (err) => {
        console.error('Admin orders subscription error:', err);
        setDataError('تعذر تحميل الطلبات. تأكد من صلاحيات الحساب وقواعد Firestore.');
        setDataLoading(false);
      }
    );

    const unsubTodayMenu = subscribeTodayMenu(
      todayKey,
      (menu) => setTodayMenu(menu),
      (err) => console.error('Admin today menu subscription error:', err)
    );

    const unsubArchive = subscribeDailyMenuArchive(
      (archive) => setMenuArchive(archive),
      (err) => console.error('Admin menu archive subscription error:', err)
    );

    const unsubSandwich = subscribeSandwichSettings(
      (settings) => setSandwichImageUrl(settings.imageUrl || DEFAULT_SANDWICH_IMAGE_URL),
      (err) => console.error('Admin sandwich settings subscription error:', err)
    );

    return () => {
      unsubDishes();
      unsubOrders();
      unsubTodayMenu();
      unsubArchive();
      unsubSandwich();
    };
  }, [isAdmin, todayKey]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FBF8F4] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <img
            src={RESTAURANT_ASSETS.logo}
            alt="مطعم ريان"
            className="w-16 h-16 rounded-full object-cover mx-auto border border-[#DFC394]"
          />
          <p className="text-sm text-[#685658]">جاري التحقق من جلسة المدير...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <AdminLogin />;
  }

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FBF8F4] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#231417] text-[#F5EDE4] border-l border-[#3B2126]">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <img
            src={RESTAURANT_ASSETS.logo}
            alt="شعار مطعم ريان"
            className="w-11 h-11 rounded-full object-cover border border-[#DFC394]/70 shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display text-xl font-bold text-white leading-tight truncate">
              {RESTAURANT_INFO.nameAr}
            </p>
            <p className="text-[11px] text-[#DFC394]">لوحة تحكم الإدارة</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#5C111D] text-white'
                    : 'text-[#D6C8C2] hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'orders' && pendingOrdersCount > 0 && (
                  <span className="tabular-nums text-[11px] font-bold bg-[#B48642] text-white px-1.5 py-0.5 rounded">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <p className="text-[11px] text-[#B8A7A1] truncate" dir="ltr">
            {user.email}
          </p>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/10 text-white rounded-lg hover:bg-white/15 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>الموقع</span>
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#5C111D]/80 text-white rounded-lg hover:bg-[#5C111D] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#231417] text-white px-4 h-14 flex items-center justify-between border-b border-[#3B2126]">
        <div className="flex items-center gap-2.5">
          <img
            src={RESTAURANT_ASSETS.logo}
            alt="مطعم ريان"
            className="w-8 h-8 rounded-full object-cover border border-[#DFC394]"
          />
          <span className="font-display text-lg font-bold">
            إدارة {RESTAURANT_INFO.nameAr}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen((v) => !v)}
          aria-label="قائمة لوحة التحكم"
          className="w-9 h-9 rounded-lg flex items-center justify-center bg-white/10 hover:bg-white/15 cursor-pointer"
        >
          {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileSidebarOpen && (
        <div className="lg:hidden bg-[#231417] text-[#F5EDE4] px-4 py-3 border-b border-[#3B2126] space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                  active ? 'bg-[#5C111D] text-white' : 'text-[#D6C8C2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'orders' && pendingOrdersCount > 0 && (
                  <span className="tabular-nums text-[11px] font-bold bg-[#B48642] text-white px-1.5 py-0.5 rounded">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>
            );
          })}
          <div className="pt-2 mt-2 border-t border-white/10 flex items-center gap-2">
            <Link
              to="/"
              className="flex-1 text-center py-2 text-xs bg-white/10 rounded-lg"
            >
              زيارة الموقع
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 py-2 text-xs bg-[#5C111D] rounded-lg cursor-pointer"
            >
              تسجيل الخروج
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
        {dataError && (
          <div className="mb-6 p-4 rounded-lg bg-[#FDF2F2] border border-[#F3C6C6] text-sm text-[#9B1C1C]">
            {dataError}
          </div>
        )}

        {dataLoading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-8 w-56 bg-[#EFE6DC] rounded" />
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 bg-white border border-[#E5D9CC] rounded-xl"
                />
              ))}
            </div>
            <div className="h-64 bg-white border border-[#E5D9CC] rounded-xl" />
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <AdminOverviewTab
                todayKey={todayKey}
                todayMenu={todayMenu}
                dishes={dishes}
                orders={orders}
                onNavigateTab={handleSelectTab}
              />
            )}
            {activeTab === 'orders' && <AdminOrdersTab orders={orders} />}
            {activeTab === 'daily-menu' && (
              <AdminDailyMenuTab
                todayKey={todayKey}
                todayMenu={todayMenu}
                menuArchive={menuArchive}
                dishes={dishes}
              />
            )}
            {activeTab === 'dishes' && (
              <AdminDishesTab
                dishes={dishes}
                sandwichImageUrl={sandwichImageUrl}
              />
            )}
            {activeTab === 'analytics' && (
              <AdminAnalyticsTab todayKey={todayKey} orders={orders} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
